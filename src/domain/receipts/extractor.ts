import type { ReceiptExtraction } from "@/contracts/index";

export interface ExtractorResult {
  /** Satisfies ReceiptExtractionSchema. */
  extraction: ReceiptExtraction;
}

/**
 * What an extractor reads. A sample carries the epoch its purchase time is offset from,
 * because `SampleReceipt.build` needs it.
 */
export type ExtractorInput =
  | { kind: "sample"; sampleId: string; epochMs: number }
  | { kind: "image"; blob: Blob };

export interface ExtractorOptions {
  signal: AbortSignal;
  timeoutMs: number;
}

export interface ReceiptExtractor {
  extract(input: ExtractorInput, opts: ExtractorOptions): Promise<ExtractorResult>;
}

export type ExtractorErrorKind = "decode" | "timeout" | "load";

export class ExtractorError extends Error {
  readonly kind: ExtractorErrorKind;

  constructor(kind: ExtractorErrorKind, message: string) {
    super(message);
    this.name = "ExtractorError";
    this.kind = kind;
  }
}
