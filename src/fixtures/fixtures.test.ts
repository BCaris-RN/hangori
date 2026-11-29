import { describe, it, expect } from "vitest";
import { DealsFeedSchema, ReceiptExtractionSchema } from "@/contracts/index";
import { dealsFeed, spikeReceipts } from "./index";

const MONTHS: Record<string, number> = {
  Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11,
};

/**
 * Each deal says when it ends twice: in words in `terms`, and as `expiresAtMs`. They must
 * agree. The convention is that the stated day is valid in full, so a deal that
 * "Expires Nov 30, 2026" ends at the start of Dec 1, 2026 UTC.
 */
function expiryFromTerms(terms: string): number | null | "unstated" {
  const dated = /Expires ([A-Z][a-z]{2}) (\d{1,2}), (\d{4})/.exec(terms);
  if (dated) {
    const [, month, day, year] = dated;
    if (!(month in MONTHS)) throw new Error(`Unknown month "${month}" in terms: ${terms}`);
    return Date.UTC(Number(year), MONTHS[month], Number(day) + 1);
  }
  if (/No expiry/.test(terms)) return null;
  return "unstated";
}

describe("fixtures/deals.json", () => {
  it("matches the DealsFeed contract", () => {
    expect(DealsFeedSchema.safeParse(dealsFeed).success).toBe(true);
  });

  it("states an end date or 'No expiry' in the terms of every deal", () => {
    for (const deal of dealsFeed.deals) {
      expect(expiryFromTerms(deal.terms), `${deal.id}: ${deal.terms}`).not.toBe("unstated");
    }
  });

  it("has an expiresAtMs that agrees with its terms text", () => {
    for (const deal of dealsFeed.deals) {
      expect(deal.expiresAtMs, `${deal.id}: ${deal.terms}`).toBe(expiryFromTerms(deal.terms));
    }
  });

  it("covers both kinds of deal, so the check above is not vacuous", () => {
    const dated = dealsFeed.deals.filter((d) => d.expiresAtMs !== null);
    const open = dealsFeed.deals.filter((d) => d.expiresAtMs === null);
    expect(dated.length).toBeGreaterThan(5);
    expect(open.length).toBeGreaterThan(3);
    expect(dated.length + open.length).toBe(16);
  });

  it("keeps every deal alive past the end of judging (Jan 29, 2027), inside March and April 2027", () => {
    const judgingEnds = Date.UTC(2027, 0, 30); // the whole of Jan 29 counts
    for (const deal of dealsFeed.deals.filter((d) => d.expiresAtMs !== null)) {
      const end = deal.expiresAtMs as number;
      expect(end, deal.id).toBeGreaterThan(judgingEnds);
      expect(end, deal.id).toBeGreaterThan(Date.UTC(2027, 2, 1));
      expect(end, deal.id).toBeLessThanOrEqual(Date.UTC(2027, 4, 1)); // a deal ending Apr 30 ends May 1, 00:00 UTC
      expect(deal.terms, deal.id).toMatch(/Expires (Mar|Apr) \d{1,2}, 2027/);
    }
  });

  it("points every deal at a restaurant that exists, with unique ids", () => {
    const restaurantIds = new Set(dealsFeed.restaurants.map((r) => r.id));
    expect(restaurantIds.size).toBe(dealsFeed.restaurants.length);
    expect(new Set(dealsFeed.deals.map((d) => d.id)).size).toBe(dealsFeed.deals.length);
    for (const deal of dealsFeed.deals) expect(restaurantIds.has(deal.restaurantId), deal.id).toBe(true);
  });
});

describe("fixtures/receipts.json", () => {
  it("holds 20 extractions that match the ReceiptExtraction contract", () => {
    expect(spikeReceipts).toHaveLength(20);
    for (const [i, r] of spikeReceipts.entries()) {
      expect(ReceiptExtractionSchema.safeParse(r).success, `receipt ${i}`).toBe(true);
    }
  });

  it("only refers to deals that exist", () => {
    const dealIds = new Set(dealsFeed.deals.map((d) => d.id));
    for (const r of spikeReceipts) if (r.dealId !== null) expect(dealIds.has(r.dealId)).toBe(true);
  });
});
