import fc from "fast-check";
import { beforeEach, describe, expect, it } from "vitest";
import { loadDeviceSettings, saveDeviceSettings, type DeviceSettings } from "./deviceSettings";

const KEY = "hangori:device-settings:v1";

const anyValue = fc.oneof(
  fc.string(),
  fc.double({ noNaN: false }),
  fc.integer(),
  fc.boolean(),
  fc.constant(null),
  fc.constantFrom("comic", "spooky", "daylight", "auto", "day", "night"),
  fc.array(fc.integer(), { maxLength: 3 }),
);

const partialObject = fc.record(
  {
    skin: anyValue,
    sky: anyValue,
    soundOn: anyValue,
    soundVolume: anyValue,
    musicOn: anyValue,
    musicVolume: anyValue,
    hapticsOn: anyValue,
    extra: anyValue,
  },
  { requiredKeys: [] },
);

const rawText = fc.oneof(
  partialObject.map((o) => JSON.stringify(o)),
  fc.string(),
  fc.jsonValue().map((v) => JSON.stringify(v)),
);

function inDomain(s: DeviceSettings): boolean {
  return (
    ["comic", "spooky", "daylight"].includes(s.skin) &&
    ["auto", "day", "night"].includes(s.sky) &&
    typeof s.soundOn === "boolean" &&
    typeof s.musicOn === "boolean" &&
    typeof s.hapticsOn === "boolean" &&
    Number.isFinite(s.soundVolume) &&
    s.soundVolume >= 0 &&
    s.soundVolume <= 1 &&
    Number.isFinite(s.musicVolume) &&
    s.musicVolume >= 0 &&
    s.musicVolume <= 1
  );
}

describe("device settings properties", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  // Feature: juice-and-skins, Property 1: sanitizing is idempotent and always in range.
  // **Validates: Requirements 6.6**
  it("load output is in-domain and stable under save and reload", () => {
    fc.assert(
      fc.property(rawText, (text) => {
        localStorage.setItem(KEY, text);
        const first = loadDeviceSettings();
        expect(inDomain(first)).toBe(true);

        saveDeviceSettings(first);
        const second = loadDeviceSettings();
        expect(second).toEqual(first);

        saveDeviceSettings(second);
        expect(loadDeviceSettings()).toEqual(first);
      }),
      { numRuns: 200 },
    );
  });
});
