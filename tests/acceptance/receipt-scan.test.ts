import { describe, it, expect } from 'vitest';
import { evaluate, check, runSequence, NOW, rules } from './helpers';
import { SampleExtractor } from '../../src/domain/receipts/sampleExtractor';
import type { ReceiptExtractor } from '../../src/domain/receipts/extractor';
import { SAMPLE_RECEIPTS } from '../../src/app/demo/samples';
import type { ReceiptExtraction } from '../../src/contracts/index';

const opts = { signal: new AbortController().signal, timeoutMs: 15_000 };
const sampleExtractor = new SampleExtractor();

/** Stands in for the OCR adapter: same fields, but shaped the way a real scan reports them. */
const scanExtractor: ReceiptExtractor = {
  async extract(input, o) {
    const { extraction } = await sampleExtractor.extract(input, o);
    return { extraction: { ...extraction, source: 'tesseract', itemCount: 0, dealId: null } };
  },
};

async function read(extractor: ReceiptExtractor, sampleId: string): Promise<ReceiptExtraction> {
  return (await extractor.extract({ kind: 'sample', sampleId, epochMs: NOW }, opts)).extraction;
}

describe('receipt scan: same rules as sample receipts', () => {
  it.each(SAMPLE_RECEIPTS.map(s => s.id))('scan of "%s" gets the same decision as the sample', async id => {
    const sample = evaluate(await read(sampleExtractor, id));
    const scan = evaluate(await read(scanExtractor, id));
    expect(scan).toEqual(sample);
  });

  it('keeps the same rule order and outcomes across a full sequence', async () => {
    const ids = SAMPLE_RECEIPTS.map(s => s.id);
    const samples = await Promise.all(ids.map(id => read(sampleExtractor, id)));
    const scans = await Promise.all(ids.map(id => read(scanExtractor, id)));
    const a = runSequence(samples);
    const b = runSequence(scans);
    expect(b.decisions.map(d => [d.reasonCode, d.outcome, d.xpAwarded, d.nextEligibleAtMs]))
      .toEqual(a.decisions.map(d => [d.reasonCode, d.outcome, d.xpAwarded, d.nextEligibleAtMs]));
    expect(b.xp).toBe(a.xp);
  });

  it('rejects a second submission of the same scanned receipt as a duplicate', async () => {
    const r = await read(scanExtractor, 'burger');
    const first = runSequence([r]);
    check(first.decisions[0], 'counted');
    check(evaluate(r, first.ledger), 'duplicate');
  });

  it('rejects a re-photographed scan with different confidence as a duplicate', async () => {
    const r = await read(scanExtractor, 'burger');
    const first = runSequence([r]);
    check(evaluate({ ...r, confidence: 0.99 }, first.ledger), 'duplicate');
  });

  it('applies the low-confidence rule to scans', async () => {
    const r = await read(scanExtractor, 'burger');
    check(evaluate({ ...r, confidence: 0.79 }), 'low_confidence');
    check(evaluate({ ...r, merchantName: null }), 'low_confidence');
    check(evaluate({ ...r, totalCents: null }), 'low_confidence');
  });

  it('awards identical XP regardless of total, item count, or confidence', async () => {
    const base = await read(scanExtractor, 'burger');
    const variants: Partial<ReceiptExtraction>[] = [
      { totalCents: 900, itemCount: 0, confidence: 0.8 },
      { totalCents: 12000, itemCount: 20, confidence: 0.8 },
      { totalCents: 1, itemCount: 1, confidence: 0.95 },
      { totalCents: 99999999, itemCount: 500, confidence: 1 },
    ];
    for (const v of variants) {
      const d = evaluate({ ...base, ...v });
      check(d, 'counted');
      expect(d.xpAwarded).toBe(rules.xpPerMeal);
    }
  });
});
