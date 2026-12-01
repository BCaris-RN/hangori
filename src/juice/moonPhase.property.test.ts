import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { moonPhase, moonPhaseFraction, type MoonPhase } from "./moonPhase";

const PHASES: readonly MoonPhase[] = [
  "new",
  "waxing-crescent",
  "first-quarter",
  "waxing-gibbous",
  "full",
  "waning-gibbous",
  "last-quarter",
  "waning-crescent",
];
const SYNODIC_MS = 29.530588853 * 86_400_000;

// 1970 to 2100
const timestamp = fc.integer({ min: 0, max: Date.UTC(2100, 0, 1) });

describe("moon phase properties", () => {
  // Feature: juice-and-skins, Property 2: moon phase is cyclic over one synodic month.
  // **Validates: Requirements 7.1**
  it("returns one of eight phases and repeats after one synodic month", () => {
    fc.assert(
      fc.property(timestamp, (t) => {
        const phase = moonPhase(t);
        expect(PHASES).toContain(phase);
        expect(moonPhase(t)).toBe(phase);

        const f1 = moonPhaseFraction(t);
        const f2 = moonPhaseFraction(t + SYNODIC_MS);
        expect(f1).toBeGreaterThanOrEqual(0);
        expect(f1).toBeLessThan(1);
        const diff = Math.abs(f1 - f2);
        expect(Math.min(diff, 1 - diff)).toBeLessThan(1e-6);

        // Bucket matches, or is adjacent when the time sits on a bucket edge.
        const i1 = PHASES.indexOf(phase);
        const i2 = PHASES.indexOf(moonPhase(t + SYNODIC_MS));
        const gap = Math.abs(i1 - i2);
        expect(Math.min(gap, 8 - gap)).toBeLessThanOrEqual(1);
      }),
      { numRuns: 200 },
    );
  });
});
