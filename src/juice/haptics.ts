import type { DeviceSettings } from "../app/deviceSettings";

export type HapticName = "tap" | "eat" | "levelup" | "cantEat";

function vibrateAvailable(): boolean {
  return typeof navigator !== "undefined" && typeof navigator.vibrate === "function";
}

/** True when this browser can vibrate. Checked once at load, for the Settings screen. */
export const HAPTIC_SUPPORTED: boolean = vibrateAvailable();

/** Vibrate/pause durations in milliseconds. Each name has its own rhythm. */
const PATTERNS: Record<HapticName, number[]> = {
  tap: [10],
  eat: [30, 40, 30],
  levelup: [40, 50, 40, 50, 120],
  cantEat: [150, 80, 150],
};

export function vibrate(name: HapticName, settings: Pick<DeviceSettings, "hapticsOn">): void {
  if (!settings.hapticsOn) return;
  if (!vibrateAvailable()) return;
  try {
    navigator.vibrate(PATTERNS[name]);
  } catch {
    // Never let a vibration break the app.
  }
}
