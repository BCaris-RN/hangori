export type MoonPhase =
  | "new"
  | "waxing-crescent"
  | "first-quarter"
  | "waxing-gibbous"
  | "full"
  | "waning-gibbous"
  | "last-quarter"
  | "waning-crescent";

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

const MS_PER_DAY = 86_400_000;
const SYNODIC_DAYS = 29.530588853;
// Reference new moon: 2000-01-06 18:14 UTC.
const REFERENCE_NEW_MOON_MS = Date.UTC(2000, 0, 6, 18, 14, 0);

/** Position in the lunar cycle: 0 = new moon, 0.5 = full moon, in [0, 1). */
export function moonPhaseFraction(dateUtcMs: number): number {
  const cycles = (dateUtcMs - REFERENCE_NEW_MOON_MS) / (SYNODIC_DAYS * MS_PER_DAY);
  const fraction = cycles - Math.floor(cycles);
  return fraction >= 1 ? 0 : fraction;
}

/** Eight-way phase bucket, centered on each principal phase. */
export function moonPhase(dateUtcMs: number): MoonPhase {
  const index = Math.floor(moonPhaseFraction(dateUtcMs) * 8 + 0.5) % 8;
  return PHASES[index];
}
