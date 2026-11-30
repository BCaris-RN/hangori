import { useCallback, useEffect, useRef, useState } from "react";
import { defaultMealRules } from "@/contracts/index";
import { useProfile, type FeedOutcome } from "@/app/ProfileProvider";
import { ExtractorError, type ReceiptExtractor } from "@/domain/receipts/extractor";
import { READ_TIMEOUT_MS, TesseractExtractor } from "@/domain/receipts/tesseractExtractor";

export type ScanState = "idle" | "reading" | "summary" | "low_confidence" | "error" | "timeout";

/** The only receipt fields kept after a scan, for the read-only Read_Summary. */
export interface ReadSummary {
  merchantName: string | null;
  purchasedAtMs: number | null;
  totalCents: number | null;
}

export interface UseReceiptScanOptions {
  /** Receives the FeedOutcome of a submitted scan (FeedScreen's `present`). */
  onOutcome: (outcome: FeedOutcome) => void;
  /** Defaults to the shared TesseractExtractor. */
  extractor?: ReceiptExtractor;
}

export interface ReceiptScan {
  state: ScanState;
  summary: ReadSummary | null;
  /** Reads a picked image. Ignored while a read is in progress. */
  scan(file: Blob): Promise<void>;
  /** Returns any terminal state to idle (retake / retry). */
  reset(): void;
}

let sharedExtractor: TesseractExtractor | null = null;

/** One lazily created extractor, so the OCR worker is shared across scans. */
function getSharedExtractor(): TesseractExtractor {
  sharedExtractor ??= new TesseractExtractor();
  return sharedExtractor;
}

export function useReceiptScan({ onOutcome, extractor }: UseReceiptScanOptions): ReceiptScan {
  const { feedExtraction } = useProfile();
  const [state, setState] = useState<ScanState>("idle");
  const [summary, setSummary] = useState<ReadSummary | null>(null);

  const controllerRef = useRef<AbortController | null>(null);
  const runRef = useRef(0);
  const readingRef = useRef(false);

  // Latest callbacks, so `scan` stays stable and never submits through a stale closure.
  const latest = useRef({ onOutcome, feedExtraction, extractor });
  latest.current = { onOutcome, feedExtraction, extractor };

  /** Abort any read in flight. Late results are ignored via the run id. */
  const cancel = useCallback(() => {
    runRef.current += 1;
    readingRef.current = false;
    controllerRef.current?.abort();
    controllerRef.current = null;
  }, []);

  useEffect(() => cancel, [cancel]);

  const scan = useCallback(async (file: Blob) => {
    if (readingRef.current) return;
    const run = ++runRef.current;
    const controller = new AbortController();
    controllerRef.current = controller;
    readingRef.current = true;
    const current = () => runRef.current === run;

    setSummary(null);
    setState("reading");

    // `file` is the only handle to the image. It is not stored, so it is released on return.
    try {
      const impl = latest.current.extractor ?? getSharedExtractor();
      const { extraction } = await impl.extract(
        { kind: "image", blob: file },
        { signal: controller.signal, timeoutMs: READ_TIMEOUT_MS },
      );
      if (!current()) return;

      if (extraction.confidence < defaultMealRules.minExtractionConfidence) {
        setState("low_confidence");
        return;
      }

      const outcome = await latest.current.feedExtraction(extraction);
      if (!current()) return;
      setSummary({
        merchantName: extraction.merchantName,
        purchasedAtMs: extraction.purchasedAtMs,
        totalCents: extraction.totalCents,
      });
      setState("summary");
      latest.current.onOutcome(outcome);
    } catch (err) {
      if (!current()) return;
      setState(err instanceof ExtractorError && err.kind === "timeout" ? "timeout" : "error");
    } finally {
      if (current()) {
        readingRef.current = false;
        controllerRef.current = null;
      }
    }
  }, []);

  const reset = useCallback(() => {
    cancel();
    setSummary(null);
    setState("idle");
  }, [cancel]);

  return { state, summary, scan, reset };
}
