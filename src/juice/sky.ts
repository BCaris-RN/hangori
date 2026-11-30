import type { DeviceSettings } from "../app/deviceSettings";

export type SkyMode = "day" | "night";

/** blendToOther: 0 = pure `mode`, 1 = fully the other mode. */
export interface SkyBlend {
  mode: SkyMode;
  blendToOther: number;
}

const DAY_START = 6 * 60;
const DAY_END = 18 * 60;
const BLEND_MINUTES = 60;

/**
 * Day runs 06:00 to 18:00. The night-to-day blend spans 06:00 to 07:00 and the
 * day-to-night blend spans 17:00 to 18:00. The mode flips when a blend completes.
 */
export function skyBlend(localMinutesSinceMidnight: number): SkyBlend {
  const m = ((localMinutesSinceMidnight % 1440) + 1440) % 1440;
  if (m < DAY_START) return { mode: "night", blendToOther: 0 };
  if (m < DAY_START + BLEND_MINUTES) {
    return { mode: "night", blendToOther: (m - DAY_START) / BLEND_MINUTES };
  }
  if (m < DAY_END - BLEND_MINUTES) return { mode: "day", blendToOther: 0 };
  if (m < DAY_END) {
    return { mode: "day", blendToOther: (m - (DAY_END - BLEND_MINUTES)) / BLEND_MINUTES };
  }
  return { mode: "night", blendToOther: 0 };
}

export function resolveSky(setting: DeviceSettings["sky"], nowMs: number): SkyBlend {
  if (setting === "day") return { mode: "day", blendToOther: 0 };
  if (setting === "night") return { mode: "night", blendToOther: 0 };
  const now = new Date(nowMs);
  return skyBlend(now.getHours() * 60 + now.getMinutes());
}
