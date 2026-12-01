import { beforeEach, describe, expect, it } from "vitest";
import {
  DEFAULT_DEVICE_SETTINGS,
  loadDeviceSettings,
  saveDeviceSettings,
  type DeviceSettings,
} from "./deviceSettings";

const KEY = "hangori:device-settings:v1";

describe("device settings", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("gives a new user the documented defaults, with the Comic skin", () => {
    const s = loadDeviceSettings();
    expect(s.skin).toBe("comic");
    expect(s).toEqual({
      skin: "comic",
      sky: "auto",
      soundOn: true,
      soundVolume: 0.6,
      musicOn: true,
      musicVolume: 0.5,
      hapticsOn: true,
    });
  });

  it("persists every field across a simulated reload", () => {
    const custom: DeviceSettings = {
      skin: "daylight",
      sky: "night",
      soundOn: false,
      soundVolume: 0.25,
      musicOn: false,
      musicVolume: 0.9,
      hapticsOn: false,
    };
    saveDeviceSettings(custom);
    // A reload re-reads from storage only.
    expect(loadDeviceSettings()).toEqual(custom);
    expect(JSON.parse(localStorage.getItem(KEY) as string)).toEqual(custom);
  });

  it("persists each field on its own", () => {
    const patches: Partial<DeviceSettings>[] = [
      { skin: "spooky" },
      { sky: "day" },
      { soundOn: false },
      { soundVolume: 0.1 },
      { musicOn: false },
      { musicVolume: 0.2 },
      { hapticsOn: false },
    ];
    for (const patch of patches) {
      localStorage.clear();
      saveDeviceSettings({ ...DEFAULT_DEVICE_SETTINGS, ...patch });
      expect(loadDeviceSettings()).toEqual({ ...DEFAULT_DEVICE_SETTINGS, ...patch });
    }
  });

  it("falls back to defaults when storage is missing or malformed", () => {
    expect(loadDeviceSettings()).toEqual(DEFAULT_DEVICE_SETTINGS);
    for (const bad of ["not json", "null", "[]", "42", '"x"', "{"]) {
      localStorage.setItem(KEY, bad);
      expect(loadDeviceSettings()).toEqual(DEFAULT_DEVICE_SETTINGS);
    }
  });

  it("falls back per field, keeping the valid fields", () => {
    localStorage.setItem(
      KEY,
      JSON.stringify({
        skin: "neon",
        sky: "night",
        soundOn: "yes",
        soundVolume: "loud",
        musicOn: false,
        musicVolume: null,
        hapticsOn: 1,
      }),
    );
    expect(loadDeviceSettings()).toEqual({
      ...DEFAULT_DEVICE_SETTINGS,
      sky: "night",
      musicOn: false,
    });
  });

  it("clamps out-of-range volumes and rejects non-finite ones", () => {
    localStorage.setItem(KEY, JSON.stringify({ soundVolume: 5, musicVolume: -2 }));
    const s = loadDeviceSettings();
    expect(s.soundVolume).toBe(1);
    expect(s.musicVolume).toBe(0);

    localStorage.setItem(KEY, '{"soundVolume":1e999}');
    expect(loadDeviceSettings().soundVolume).toBe(DEFAULT_DEVICE_SETTINGS.soundVolume);
  });
});
