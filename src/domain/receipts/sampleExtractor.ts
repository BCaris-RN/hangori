import { findSample } from "@/app/demo/samples";
import type {
  ExtractorInput,
  ExtractorOptions,
  ExtractorResult,
  ReceiptExtractor,
} from "./extractor";

/** Wraps the sample receipts. Resolves immediately with exactly what `build` returns. */
export class SampleExtractor implements ReceiptExtractor {
  async extract(input: ExtractorInput, _opts?: ExtractorOptions): Promise<ExtractorResult> {
    if (input.kind !== "sample") {
      throw new Error("SampleExtractor only reads sample inputs");
    }
    const sample = findSample(input.sampleId);
    if (!sample) throw new Error(`Unknown sample receipt: ${input.sampleId}`);
    return { extraction: sample.build(input.epochMs) };
  }
}
