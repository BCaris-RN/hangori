import { defaultMealRules, type ReceiptExtraction } from "@/contracts/index";
import { dealsFeed, spikeReceipts } from "@/fixtures/index";
import {
  ExtractorError,
  type ExtractorInput,
  type ExtractorOptions,
  type ExtractorResult,
  type ReceiptExtractor,
} from "./extractor";
import { prepareImage } from "./image";
import {
  dollarsToCents,
  parseMerchant,
  parsePurchaseTime,
  parseReceiptId,
  parseTotal,
  toPurchasedAtMs,
} from "./parsers";

/** The slice of a tesseract.js worker this extractor uses. */
export interface OcrWorker {
  recognize(image: unknown): Promise<{ data: { text: string; confidence: number } }>;
  terminate(): Promise<unknown>;
}

export interface OcrWorkerPaths {
  workerPath: string;
  corePath: string;
  langPath: string;
  gzip: boolean;
}

/** Same-origin OCR assets served by vite.config.ts. */
export const OCR_PATHS: OcrWorkerPaths = {
  workerPath: "/ocr/worker.min.js",
  corePath: "/ocr",
  langPath: "/ocr",
  gzip: false,
};

export const READ_TIMEOUT_MS = 15_000;

export interface TesseractExtractorDeps {
  /** Creates a ready worker. Rejections are reported as ExtractorError("load"). */
  createWorker?: () => Promise<OcrWorker>;
  /** Turns the blob into whatever the worker's `recognize` accepts. */
  prepare?: (blob: Blob) => Promise<unknown>;
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (handle: unknown) => void;
}

/**
 * tesseract.js starts its worker from a blob: URL, where root-relative paths like "/ocr/..."
 * cannot resolve. Turn them into absolute URLs on the page's own origin (still same-origin).
 */
export function absoluteOcrPaths(base: string, paths: OcrWorkerPaths = OCR_PATHS): OcrWorkerPaths {
  const abs = (p: string) => new URL(p, base).href;
  return { ...paths, workerPath: abs(paths.workerPath), corePath: abs(paths.corePath), langPath: abs(paths.langPath) };
}

async function defaultCreateWorker(): Promise<OcrWorker> {
  const { createWorker } = await import("tesseract.js");
  const paths = typeof location !== "undefined" ? absoluteOcrPaths(location.href) : OCR_PATHS;
  return (await createWorker("eng", 1, { ...paths, logger: () => {} })) as OcrWorker;
}

/** Same normalization as the meal fingerprint: NFKD, strip diacritics, a-z0-9 lowercase. */
function normalizeName(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

type Category = ReceiptExtraction["merchantCategory"];

function buildCategoryIndex(): Map<string, Category> {
  const index = new Map<string, Category>();
  for (const r of spikeReceipts) {
    if (r.merchantName && (r.merchantCategory === "food" || r.merchantCategory === "other")) {
      index.set(normalizeName(r.merchantName), r.merchantCategory);
    }
  }
  for (const r of dealsFeed.restaurants) index.set(normalizeName(r.name), "food");
  return index;
}

let categoryIndex: Map<string, Category> | null = null;

export function lookupMerchantCategory(merchantName: string | null): Category {
  if (!merchantName) return "unknown";
  categoryIndex ??= buildCategoryIndex();
  return categoryIndex.get(normalizeName(merchantName)) ?? "unknown";
}

/** Parse OCR output into a ReceiptExtraction. Pure, so it can be tested without a worker. */
export function extractionFromText(text: string, rawConfidence: number): ReceiptExtraction {
  const merchantName = parseMerchant(text);
  const totalCents = dollarsToCents(parseTotal(text));
  const purchasedAtMs = toPurchasedAtMs(parsePurchaseTime(text));
  const receiptId = parseReceiptId(text);

  let confidence = Number.isFinite(rawConfidence) ? Math.min(1, Math.max(0, rawConfidence / 100)) : 0;
  if (merchantName === null || totalCents === null) {
    const ceiling = Math.max(0, defaultMealRules.minExtractionConfidence - 0.01);
    confidence = Math.min(confidence, ceiling);
  }

  return {
    merchantName,
    merchantCategory: lookupMerchantCategory(merchantName),
    purchasedAtMs,
    totalCents,
    receiptId,
    itemCount: 0,
    confidence,
    source: "tesseract",
    dealId: null,
  };
}

function abortError(): Error {
  const err = new Error("Receipt read was cancelled.");
  err.name = "AbortError";
  return err;
}

export class TesseractExtractor implements ReceiptExtractor {
  private worker: Promise<OcrWorker> | null = null;
  private readonly deps: Required<TesseractExtractorDeps>;

  constructor(deps: TesseractExtractorDeps = {}) {
    this.deps = {
      createWorker: deps.createWorker ?? defaultCreateWorker,
      prepare: deps.prepare ?? prepareImage,
      setTimer: deps.setTimer ?? ((fn, ms) => setTimeout(fn, ms)),
      clearTimer: deps.clearTimer ?? ((h) => clearTimeout(h as ReturnType<typeof setTimeout>)),
    };
  }

  /** Lazily create the shared worker. A failed creation is not cached. */
  private getWorker(): Promise<OcrWorker> {
    if (!this.worker) {
      const pending = this.deps
        .createWorker()
        .catch((err: unknown) => {
          if (this.worker === pending) this.worker = null;
          throw err instanceof ExtractorError
            ? err
            : new ExtractorError("load", "Hangori couldn't load the receipt reader.");
        });
      this.worker = pending;
    }
    return this.worker;
  }

  /** Drop the current worker (if it is still the one given) and terminate it. */
  private discardWorker(pending: Promise<OcrWorker>): void {
    if (this.worker === pending) this.worker = null;
    pending.then((w) => w.terminate()).catch(() => {});
  }

  async extract(input: ExtractorInput, opts?: ExtractorOptions): Promise<ExtractorResult> {
    if (input.kind !== "image") {
      throw new Error("TesseractExtractor only reads image inputs");
    }
    const timeoutMs = opts?.timeoutMs ?? READ_TIMEOUT_MS;
    const signal = opts?.signal;
    if (signal?.aborted) throw abortError();

    let timer: unknown;
    let onAbort: (() => void) | undefined;
    let workerRef: Promise<OcrWorker> | null = null;

    const guard = new Promise<never>((_, reject) => {
      timer = this.deps.setTimer(() => {
        if (workerRef) this.discardWorker(workerRef);
        reject(new ExtractorError("timeout", "Reading this receipt took too long."));
      }, timeoutMs);
      if (signal) {
        onAbort = () => {
          if (workerRef) this.discardWorker(workerRef);
          reject(abortError());
        };
        signal.addEventListener("abort", onAbort, { once: true });
      }
    });

    const work = (async (): Promise<ExtractorResult> => {
      const image = await this.deps.prepare(input.blob);
      workerRef = this.getWorker();
      const worker = await workerRef;
      let result: { data: { text: string; confidence: number } };
      try {
        result = await worker.recognize(image);
      } catch {
        throw new ExtractorError("decode", "Hangori couldn't read text from this image.");
      }
      return { extraction: extractionFromText(result.data.text ?? "", result.data.confidence) };
    })();
    // Avoid an unhandled rejection if the guard wins the race.
    work.catch(() => {});

    try {
      return await Promise.race([work, guard]);
    } finally {
      this.deps.clearTimer(timer);
      if (signal && onAbort) signal.removeEventListener("abort", onAbort);
      guard.catch(() => {});
    }
  }

  /** Terminate the shared worker. Safe to call at any time. */
  async dispose(): Promise<void> {
    const pending = this.worker;
    this.worker = null;
    if (pending) await pending.then((w) => w.terminate()).catch(() => {});
  }
}
