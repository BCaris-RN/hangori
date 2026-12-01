import { describe, expect, it } from "vitest";
import { moonPhase, moonPhaseFraction } from "./moonPhase";

const DAY_FRACTION = 1 / 29.530588853;

/** Circular distance between two cycle fractions. */
function dist(a: number, b: number): number {
  const d = Math.abs(a - b) % 1;
  return Math.min(d, 1 - d);
}

describe("moon phase", () => {
  const cases: Array<[string, number, number]> = [
    ["new moon 2026-12-09 00:51 UTC", Date.UTC(2026, 11, 9, 0, 51), 0],
    ["full moon 2026-12-24 01:28 UTC", Date.UTC(2026, 11, 24, 1, 28), 0.5],
    ["new moon 2027-01-07 20:24 UTC", Date.UTC(2027, 0, 7, 20, 24), 0],
    ["full moon 2027-01-22 12:17 UTC", Date.UTC(2027, 0, 22, 12, 17), 0.5],
  ];

  for (const [name, ms, target] of cases) {
    it(`${name} is within about one day of the target phase`, () => {
      expect(dist(moonPhaseFraction(ms), target)).toBeLessThanOrEqual(DAY_FRACTION * 1.1);
    });
  }

  it("buckets new and full moons", () => {
    expect(moonPhase(Date.UTC(2026, 11, 9, 0, 51))).toBe("new");
    expect(moonPhase(Date.UTC(2026, 11, 24, 1, 28))).toBe("full");
  });
});
