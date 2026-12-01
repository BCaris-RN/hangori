import { describe, expect, it } from "vitest";
import { SAMPLE_RECEIPTS } from "@/app/demo/samples";
import { SampleExtractor } from "./sampleExtractor";
import {
  dollarsToCents,
  parseMerchant,
  parsePurchaseTime,
  parseReceiptId,
  parseTotal,
  toPurchasedAtMs,
} from "./parsers";

const EPOCH = Date.UTC(2025, 9, 30, 12, 0, 0);
const opts = { signal: new AbortController().signal, timeoutMs: 1000 };

describe("SampleExtractor", () => {
  it.each(SAMPLE_RECEIPTS.map((s) => s.id))("returns the built receipt for %s", async (id) => {
    const sample = SAMPLE_RECEIPTS.find((s) => s.id === id)!;
    const { extraction } = await new SampleExtractor().extract(
      { kind: "sample", sampleId: id, epochMs: EPOCH },
      opts,
    );
    expect(extraction).toEqual(sample.build(EPOCH));
  });

  it("rejects unknown samples and image inputs", async () => {
    const ex = new SampleExtractor();
    await expect(ex.extract({ kind: "sample", sampleId: "nope", epochMs: EPOCH }, opts)).rejects.toThrow();
    await expect(ex.extract({ kind: "image", blob: new Blob([]) }, opts)).rejects.toThrow();
  });
});

describe("parseMerchant", () => {
  it("takes the first substantial line and strips symbols", () => {
    expect(parseMerchant("*Tavvlethorn Tacos*\nTotal 5.00")).toBe("Tavvlethorn Tacos");
  });
  it("returns null for empty text", () => {
    expect(parseMerchant("  \n ")).toBeNull();
  });
});

describe("parsePurchaseTime", () => {
  it("reads a named-month date with time", () => {
    expect(parsePurchaseTime("Shop\nNov 3, 2025, 6:42 PM\nx")).toBe("Nov 3, 2025 6:42 PM");
  });
  it("reads a numeric date with time", () => {
    expect(parsePurchaseTime("11/03/2025 18:42")).toBe("11/03/2025 18:42");
  });
  it("reads an ISO date", () => {
    expect(parsePurchaseTime("Date 2025-11-03T18:42 ok")).toBe("2025-11-03T18:42");
  });
  it("returns null when there is no date", () => {
    expect(parsePurchaseTime("Total $5.00")).toBeNull();
    expect(toPurchasedAtMs(null)).toBeNull();
  });
  it("converts to epoch ms", () => {
    expect(toPurchasedAtMs("Nov 3, 2025 6:42 PM")).toBe(new Date(2025, 10, 3, 18, 42).getTime());
    expect(toPurchasedAtMs("2025-11-03")).toBe(new Date(2025, 10, 3).getTime());
  });
});

describe("parseTotal", () => {
  it("reads a total on the same line", () => {
    expect(parseTotal("Subtotal $10.00\nTotal $12.34")).toBe(12.34);
    expect(dollarsToCents(12.34)).toBe(1234);
  });
  it("reads a total on the next line", () => {
    expect(parseTotal("TOTAL\n$1,234.50")).toBe(1234.5);
  });
  it("ignores item counts and falls back to the largest amount", () => {
    expect(parseTotal("Total items 3\n$4.00\n$9.25")).toBe(9.25);
  });
  it("returns null with no amount", () => {
    expect(parseTotal("hello")).toBeNull();
    expect(dollarsToCents(null)).toBeNull();
  });
});

describe("parseReceiptId", () => {
  it("reads and normalizes IDs for each prefix", () => {
    expect(parseReceiptId("Receipt # ab12cd34")).toBe("AB12CD34");
    expect(parseReceiptId("Order #xyz98765")).toBe("XYZ98765");
    expect(parseReceiptId("Ref # q1w2e3r4")).toBe("Q1W2E3R4");
    expect(parseReceiptId("Invoice #INV00123")).toBe("INV00123");
  });
  it("returns null when absent", () => {
    expect(parseReceiptId("no id here")).toBeNull();
  });
});
