// @vitest-environment node
//
// Golden test (Req 3.4, 3.5, 10.1): the 20 synthetic receipt images in
// spikes/receipts/output/ go through the real TesseractExtractor. At least 17 must have
// merchant, purchase time, total and receipt ID (where ground truth has one) all correct. R014 (tilted) counts like any
// other receipt; there is no separate assertion for it.
//
// Runs tesseract.js under Node (its Node worker is picked automatically outside a browser),
// loading eng.traineddata from the spike folder, the same way the spike runs it.

import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import { createWorker } from "tesseract.js";
import { ReceiptExtractionSchema } from "@/contracts/index";
import { TesseractExtractor, type OcrWorker } from "./tesseractExtractor";

const SPIKE_DIR = fileURLToPath(new URL("../../../spikes/receipts/", import.meta.url));
const OUT_DIR = path.join(SPIKE_DIR, "output");
const require = createRequire(import.meta.url);

interface SpikeReceipt {
  id: string;
  label: string;
  merchant: string;
  purchaseTime?: string | null;
  purchaseDate?: string;
  total: number;
  receiptId?: string | null;
}

const { receipts } = require(path.join(SPIKE_DIR, "receipts.js")) as { receipts: SpikeReceipt[] };

// ── Spike scoring (ported from spikes/receipts/extract.js) ────────────────────

function normalize(s: string | null): string {
  return s ? s.toLowerCase().replace(/[^a-z0-9 ]/g, "").replace(/\s+/g, " ").trim() : "";
}

function merchantMatch(extracted: string | null, expected: string): boolean {
  if (!extracted) return false;
  const e = normalize(extracted);
  const x = normalize(expected);
  return e === x || e.includes(x) || x.includes(e);
}

/** Expected time string to epoch ms, using the spike's normalization. */
function expectedMs(expected: string): number {
  const s = expected
    .replace(/\s+/g, " ")
    .replace(/,(\s*[\dOo]{1,2}:[\dOo]{2})/, "$1")
    .replace(/([\dOo]{1,2}):([\dOo]{2})/, (_m, h: string, mm: string) =>
      `${h.replace(/[Oo]/g, "0")}:${mm.replace(/[Oo]/g, "0")}`,
    );
  return new Date(s).getTime();
}

/** One-minute tolerance, like the spike's timeMatch. */
function timeMatch(extractedMs: number | null, expected: string | null): boolean {
  if (extractedMs === null || expected === null) return extractedMs === null && expected === null;
  const b = expectedMs(expected);
  return !Number.isNaN(b) && Math.abs(extractedMs - b) <= 60_000;
}

function totalMatch(extractedCents: number | null, expected: number): boolean {
  if (extractedCents === null) return false;
  return Math.abs(extractedCents / 100 - expected) < 0.015;
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const dp = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)),
  );
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] =
        a[i - 1] === b[j - 1]
          ? dp[i - 1][j - 1]
          : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
    }
  }
  return dp[a.length][b.length];
}

function receiptIdMatch(extracted: string | null, expected: string | null | undefined): boolean {
  if (!expected) return true;
  if (!extracted) return false;
  const ocr = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/O/g, "0").replace(/I/g, "1");
  return levenshtein(ocr(extracted), ocr(expected)) <= 1;
}

// ── Test ──────────────────────────────────────────────────────────────────────

const PASS_BAR = 17;

describe("TesseractExtractor golden set", () => {
  const extractor = new TesseractExtractor({
    // Node worker, eng.traineddata from the spike folder (uncompressed).
    createWorker: async () =>
      (await createWorker("eng", 1, {
        langPath: SPIKE_DIR,
        gzip: false,
        cacheMethod: "none",
        logger: () => {},
      })) as unknown as OcrWorker,
    // Node has no createImageBitmap/canvas; recognize accepts a Buffer.
    prepare: async (blob: Blob) => Buffer.from(await blob.arrayBuffer()),
  });

  afterAll(async () => {
    await extractor.dispose();
  });

  it(
    `reads at least ${PASS_BAR} of 20 receipts with every field correct`,
    async () => {
      expect(receipts).toHaveLength(20);

      const lines: string[] = [];
      let allCorrect = 0;

      for (const r of receipts) {
        const file = path.join(OUT_DIR, `${r.id}-${r.label}.png`);
        expect(existsSync(file), `missing image ${file}`).toBe(true);

        const bytes = await readFile(file);
        const blob = new Blob([new Uint8Array(bytes)], { type: "image/png" });
        const { extraction } = await extractor.extract(
          { kind: "image", blob },
          { signal: new AbortController().signal, timeoutMs: 120_000 },
        );
        expect(ReceiptExtractionSchema.safeParse(extraction).success).toBe(true);

        const expectedTime = r.purchaseTime ?? r.purchaseDate ?? null;
        const score = {
          merchant: merchantMatch(extraction.merchantName, r.merchant),
          time: timeMatch(extraction.purchasedAtMs, expectedTime),
          total: totalMatch(extraction.totalCents, r.total),
          receiptId: receiptIdMatch(extraction.receiptId, r.receiptId),
        };
        // Every field right: merchant, time, total and receipt ID (where ground truth has one).
        const ok = score.merchant && score.time && score.total && score.receiptId;
        if (ok) allCorrect++;
        lines.push(
          `${ok ? "PASS" : "FAIL"} ${r.id} ${r.label} ` +
            `merchant:${score.merchant} time:${score.time} total:${score.total} id:${score.receiptId}`,
        );
      }

      console.log(`${lines.join("\n")}\nAll fields correct: ${allCorrect}/20 (bar ${PASS_BAR})`);
      expect(allCorrect).toBeGreaterThanOrEqual(PASS_BAR);
    },
    900_000,
  );
});
