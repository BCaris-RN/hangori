import { useCallback, useEffect, useState } from "react";
import { applySkin } from "../juice/skin";

export interface DeviceSettings {
  skin: "comic" | "spooky" | "daylight";
  sky: "auto" | "day" | "night";
  soundOn: boolean;
  soundVolume: number;
  musicOn: boolean;
  musicVolume: number;
  hapticsOn: boolean;
}

export const DEFAULT_DEVICE_SETTINGS: DeviceSettings = {
  skin: "comic",
  sky: "auto",
  soundOn: true,
  soundVolume: 0.6,
  musicOn: false,
  musicVolume: 0.5,
  hapticsOn: true,
};

const STORAGE_KEY = "hangori:device-settings:v1";

const SKINS: readonly DeviceSettings["skin"][] = ["comic", "spooky", "daylight"];
const SKIES: readonly DeviceSettings["sky"][] = ["auto", "day", "night"];

function pickEnum<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

function pickBool(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function pickVolume(value: unknown, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(1, Math.max(0, value));
}

/** Validate each field alone; a bad field falls back to its own default. */
function sanitize(raw: unknown): DeviceSettings {
  const d = DEFAULT_DEVICE_SETTINGS;
  const o: Record<string, unknown> =
    raw !== null && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  return {
    skin: pickEnum(o.skin, SKINS, d.skin),
    sky: pickEnum(o.sky, SKIES, d.sky),
    soundOn: pickBool(o.soundOn, d.soundOn),
    soundVolume: pickVolume(o.soundVolume, d.soundVolume),
    musicOn: pickBool(o.musicOn, d.musicOn),
    musicVolume: pickVolume(o.musicVolume, d.musicVolume),
    hapticsOn: pickBool(o.hapticsOn, d.hapticsOn),
  };
}

export function loadDeviceSettings(): DeviceSettings {
  try {
    const text = localStorage.getItem(STORAGE_KEY);
    if (text === null) return { ...DEFAULT_DEVICE_SETTINGS };
    return sanitize(JSON.parse(text));
  } catch {
    return { ...DEFAULT_DEVICE_SETTINGS };
  }
}

const listeners = new Set<(s: DeviceSettings) => void>();

export function saveDeviceSettings(s: DeviceSettings): void {
  const clean = sanitize(s);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // Private mode or quota: the in-memory value still applies this session.
  }
  for (const fn of listeners) fn(clean);
}

export function subscribeDeviceSettings(fn: (s: DeviceSettings) => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function useDeviceSettings(): [
  DeviceSettings,
  (patch: Partial<DeviceSettings>) => void,
] {
  const [settings, setSettings] = useState<DeviceSettings>(loadDeviceSettings);

  useEffect(() => subscribeDeviceSettings(setSettings), []);

  useEffect(() => {
    applySkin(settings.skin);
  }, [settings.skin]);

  const update = useCallback((patch: Partial<DeviceSettings>) => {
    saveDeviceSettings({ ...loadDeviceSettings(), ...patch });
  }, []);

  return [settings, update];
}
