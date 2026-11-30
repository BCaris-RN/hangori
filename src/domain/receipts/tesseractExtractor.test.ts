import { afterEach, describe, expect, it, vi } from "vitest";
import { defaultMealRules, ReceiptExtractionSchema } from "@/contracts/index";
import { dealsFeed } from "@/fixtures/index";
import { ExtractorError } from "./extractor";
import { TesseractExtractor, extractionFromText, type OcrWorker } from "./tesseractExtractor";

const opts = { signal: new AbortController().signal, timeoutMs: 1000 };
const input = { kind: "image" as const, blob: new Blob(["x"]) };
const min = defaultMealRules.minExtractionConfidence;
const knownName = dealsFeed.restaurants[0].name;

function fakeWorker(text: string, confidence = 95): OcrWorker {
  return {
    recognize: vi.fn(async () => ({ data: { text, confidence } })),
    terminate: vi.fn(async () => undefined),
  };
}

afterEach(() => vi.unstubAllGlobals());

describe("TesseractExtractor errors", () => {
  it("throws kind decode for a non-image Blob", async () => {
    vi.stubGlobal("createImageBitmap", () => Promise.reject(new Error("bad image")));
    vi.stubGlobal("URL", { createObjectURL: () => "blob:x", revokeObjectURL: () => {} });
    vi.stubGlobal(
      "Image",
      class {
        onerror: (() => void) | null = null;
        set src(_v: string) {
          queueMicrotask(() => this.onerror?.());
        }
      },
    );
    const createWorker = vi.fn(async () => fakeWorker(""));
    const ex = new TesseractExtractor({ createWorker });
    await expect(ex.extract({ kind: "image", blob: new Blob(["not an image"]) }, opts)).rejects.toMatchObject({
      name: "ExtractorError",
      kind: "decode",
    });
  });

  it("throws kind decode when recognize fails", async () => {
    const worker = fakeWorker("");
    worker.recognize = vi.fn(async () => {
      throw new Error("boom");
    });
    const ex = new TesseractExtractor({ createWorker: async () => worker, prepare: async () => ({}) });
    await expect(ex.extract(input, opts)).rejects.toMatchObject({ kind: "decode" });
  });

  it("throws kind load when the worker cannot be created, and retries next call", async () => {
    const createWorker = vi
      .fn<() => Promise<OcrWorker>>()
      .mockRejectedValueOnce(new Error("asset 404"))
      .mockResolvedValue(fakeWorker(`${knownName}\nTotal $9.00`));
    const ex = new TesseractExtractor({ createWorker, prepare: async () => ({}) });
    const err = await ex.extract(input, opts).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ExtractorError);
    expect((err as ExtractorError).kind).toBe("load");
    await expect(ex.extract(input, opts)).resolves.toBeDefined();
    expect(createWorker).toHaveBeenCalledTimes(2);
  });

  it("throws kind timeout, terminates the worker, and recreates it on the next call", async () => {
    const hung: OcrWorker = {
      recognize: vi.fn(() => new Promise<never>(() => {})),
      terminate: vi.fn(async () => undefined),
    };
    const good = fakeWorker(`${knownName}\nTotal $9.00`);
    const createWorker = vi
      .fn<() => Promise<OcrWorker>>()
      .mockResolvedValueOnce(hung)
      .mockResolvedValue(good);
    let fire: (() => void) | undefined;
    const setTimer = vi.fn((fn: () => void) => {
      fire = fn;
      return 1;
    });
    const clearTimer = vi.fn();
    const ex = new TesseractExtractor({ createWorker, prepare: async () => ({}), setTimer, clearTimer });

    const first = ex.extract(input, opts);
    const settled = first.catch((e: unknown) => e);
    await vi.waitFor(() => expect(hung.recognize).toHaveBeenCalled());
    fire!();
    const err = await settled;
    expect((err as ExtractorError).kind).toBe("timeout");
    expect(clearTimer).toHaveBeenCalled();
    await vi.waitFor(() => expect(hung.terminate).toHaveBeenCalled());

    await expect(ex.extract(input, opts)).resolves.toBeDefined();
    expect(createWorker).toHaveBeenCalledTimes(2);
    expect(good.recognize).toHaveBeenCalledTimes(1);
  });
});

describe("TesseractExtractor confidence and category", () => {
  const run = async (text: string, confidence = 95) => {
    const ex = new TesseractExtractor({
      createWorker: async () => fakeWorker(text, confidence),
      prepare: async () => ({}),
    });
    return (await ex.extract(input, opts)).extraction;
  };

  it("passes ReceiptExtractionSchema and keeps high confidence for a complete read", async () => {
    const extraction = await run(`${knownName}\nOct 30, 2025 12:00 PM\nTotal $9.00`);
    expect(ReceiptExtractionSchema.safeParse(extraction).success).toBe(true);
    expect(extraction.merchantCategory).toBe("food");
    expect(extraction.totalCents).toBe(900);
    expect(extraction.confidence).toBeGreaterThanOrEqual(min);
  });

  it("forces confidence below the minimum when the merchant is null", async () => {
    const extraction = await run("  \n ");
    expect(extraction.merchantName).toBeNull();
    expect(extraction.confidence).toBeLessThan(min);
    expect(ReceiptExtractionSchema.safeParse(extraction).success).toBe(true);
  });

  it("forces confidence below the minimum when the total is null", async () => {
    const extraction = await run(`${knownName}\nThank you`);
    expect(extraction.totalCents).toBeNull();
    expect(extraction.confidence).toBeLessThan(min);
  });

  it("yields category unknown for an unrecognized merchant", async () => {
    const extraction = await run("Zzyzx Qwerty Holdings\nTotal $9.00");
    expect(extraction.merchantCategory).toBe("unknown");
    expect(ReceiptExtractionSchema.safeParse(extraction).success).toBe(true);
  });

  it("clamps out-of-range and non-finite OCR confidence", () => {
    expect(extractionFromText(`${knownName}\nTotal $9.00`, 250).confidence).toBe(1);
    expect(extractionFromText(`${knownName}\nTotal $9.00`, Number.NaN).confidence).toBe(0);
  });
});
