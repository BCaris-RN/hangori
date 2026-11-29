import { describe, it, expect } from "vitest";
import fc from "fast-check";
import type { CountedMeal } from "@/contracts/index";
import { DAY_MS, HOUR_MS, MINUTE_MS, formatAgo, formatGap, formatWait } from "./time";
import { nearestMeal } from "./gap";

describe("formatWait", () => {
  it("renders hours and minutes, rounding up to the next minute", () => {
    expect(formatWait(2 * HOUR_MS + 10 * MINUTE_MS)).toBe("2h 10m");
    expect(formatWait(2 * HOUR_MS + 9 * MINUTE_MS + 1)).toBe("2h 10m");
    expect(formatWait(16 * HOUR_MS)).toBe("16h");
    expect(formatWait(0)).toBe("now");
  });
});

describe("formatGap", () => {
  it("shows minutes under an hour and hours with minutes from an hour up", () => {
    expect(formatGap(30 * MINUTE_MS)).toBe("30 min");
    expect(formatGap(59 * MINUTE_MS)).toBe("59 min");
    expect(formatGap(HOUR_MS)).toBe("1h");
    expect(formatGap(70 * MINUTE_MS)).toBe("1h 10m");
  });

  it("ignores direction", () => {
    expect(formatGap(-30 * MINUTE_MS)).toBe(formatGap(30 * MINUTE_MS));
  });
});

describe("formatAgo", () => {
  it("says how long ago a purchase was", () => {
    expect(formatAgo(50 * MINUTE_MS)).toBe("50 min ago");
    expect(formatAgo(8 * HOUR_MS)).toBe("8 hours ago");
    expect(formatAgo(HOUR_MS)).toBe("1 hour ago");
    expect(formatAgo(3 * DAY_MS)).toBe("3 days ago");
    expect(formatAgo(10 * 1000)).toBe("just now");
  });

  it("uses hours up to two days, then days", () => {
    expect(formatAgo(47 * HOUR_MS)).toBe("47 hours ago");
    expect(formatAgo(48 * HOUR_MS)).toBe("2 days ago");
  });

  it("moves a 60-minute rounding up into hours, not '60 min'", () => {
    expect(formatAgo(59.8 * MINUTE_MS)).toBe("1 hour ago");
  });

  it("describes a purchase dated in the future", () => {
    expect(formatAgo(-24 * HOUR_MS)).toBe("in 24 hours");
    expect(formatAgo(-5 * MINUTE_MS)).toBe("in 5 min");
  });

  it("never returns an empty string or a negative number, for any age", () => {
    fc.assert(
      fc.property(fc.integer({ min: -10 * DAY_MS, max: 10 * DAY_MS }), (age) => {
        const text = formatAgo(age);
        expect(text.length).toBeGreaterThan(0);
        expect(text).not.toMatch(/-\d/);
      }),
    );
  });
});

describe("nearestMeal", () => {
  const meal = (purchasedAtMs: number): CountedMeal => ({
    id: String(purchasedAtMs),
    fingerprint: String(purchasedAtMs),
    merchantName: "Test",
    purchasedAtMs,
    totalCents: 100,
    xpAwarded: 10,
    savedCents: null,
    dealId: null,
    recordedAtMs: purchasedAtMs,
  });
  const T = 10 * DAY_MS;

  it("is null when nothing has been counted", () => {
    expect(nearestMeal(T, [])).toBeNull();
  });

  it("finds the closest meal and says whether the receipt came after it", () => {
    const meals = [meal(T - 8 * HOUR_MS), meal(T - 50 * MINUTE_MS)];
    expect(nearestMeal(T - 20 * MINUTE_MS, meals)).toEqual({ gapMs: 30 * MINUTE_MS, receiptIsAfter: true });
  });

  it("says the receipt came first when the closest meal is later", () => {
    expect(nearestMeal(T, [meal(T + 2 * HOUR_MS)])).toEqual({ gapMs: 2 * HOUR_MS, receiptIsAfter: false });
  });

  it("gives a tie to the earlier meal", () => {
    expect(nearestMeal(T, [meal(T + HOUR_MS), meal(T - HOUR_MS)])).toEqual({ gapMs: HOUR_MS, receiptIsAfter: true });
  });

  it("always returns the true minimum gap", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 5 * DAY_MS }),
        fc.array(fc.integer({ min: 0, max: 5 * DAY_MS }), { minLength: 1, maxLength: 12 }),
        (t, times) => {
          const found = nearestMeal(t, times.map(meal));
          expect(found?.gapMs).toBe(Math.min(...times.map((m) => Math.abs(t - m))));
        },
      ),
    );
  });
});
