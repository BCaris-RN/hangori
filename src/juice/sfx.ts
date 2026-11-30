import type { DeviceSettings } from "../app/deviceSettings";

export type SfxName = "tap" | "hatch" | "chomp" | "levelup" | "evolve" | "buzz";

interface Note {
  /** Frequency in Hz. */
  f: number;
  /** Start offset in seconds. */
  at: number;
  /** Duration in seconds. */
  dur: number;
  type: "square" | "triangle";
  /** Relative loudness, 0..1. */
  gain: number;
}

const note = (
  f: number,
  at: number,
  dur: number,
  type: Note["type"] = "square",
  gain = 1,
): Note => ({ f, at, dur, type, gain });

// Pitches: C5 523, E5 659, G5 784, C6 1047, E6 1319, G6 1568
const SOUNDS: Record<SfxName, Note[]> = {
  tap: [note(880, 0, 0.05, "square", 0.6)],
  hatch: [note(330, 0, 0.1, "triangle"), note(494, 0.08, 0.1, "triangle"), note(740, 0.16, 0.16, "triangle")],
  chomp: [note(220, 0, 0.07), note(165, 0.09, 0.09)],
  levelup: [note(523, 0, 0.09), note(659, 0.09, 0.09), note(784, 0.18, 0.09), note(1047, 0.27, 0.2)],
  evolve: [
    note(523, 0, 0.12, "triangle"),
    note(659, 0.12, 0.12, "triangle"),
    note(784, 0.24, 0.12, "triangle"),
    note(1047, 0.36, 0.14, "square"),
    note(784, 0.5, 0.1, "triangle"),
    note(1047, 0.6, 0.12, "square"),
    note(1319, 0.72, 0.14, "square"),
    note(1568, 0.86, 0.45, "square"),
  ],
  buzz: [note(110, 0, 0.12), note(110, 0.17, 0.12)],
};

/** Overall ceiling so a 100% volume setting is still comfortable. */
const MASTER_GAIN = 0.25;

let ctx: AudioContext | null = null;

function getContextCtor(): typeof AudioContext | undefined {
  if (typeof window === "undefined") return undefined;
  const w = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return w.AudioContext ?? w.webkitAudioContext;
}

/** The one shared AudioContext, created lazily. Returns null when Web Audio is missing. */
export function getAudioContext(): AudioContext | null {
  if (ctx) return ctx;
  try {
    const Ctor = getContextCtor();
    if (!Ctor) return null;
    ctx = new Ctor();
    return ctx;
  } catch {
    return null;
  }
}

/** Call from a user gesture: creates the context if needed and resumes it. */
export function unlockAudio(): void {
  try {
    const c = getAudioContext();
    if (c && c.state !== "running") {
      void c.resume().catch(() => undefined);
    }
  } catch {
    // Web Audio unavailable: nothing to unlock.
  }
}

export function isAudioUnlocked(): boolean {
  return ctx !== null && ctx.state === "running";
}

export function playSfx(
  name: SfxName,
  settings: Pick<DeviceSettings, "soundOn" | "soundVolume">,
): void {
  if (!settings.soundOn) return;
  try {
    const c = ctx;
    if (!c || c.state !== "running") return;
    const volume = Math.min(1, Math.max(0, settings.soundVolume));
    if (volume === 0) return;
    const start = c.currentTime;
    for (const n of SOUNDS[name]) {
      const osc = c.createOscillator();
      const gain = c.createGain();
      const peak = MASTER_GAIN * volume * n.gain;
      const t0 = start + n.at;
      const t1 = t0 + n.dur;
      osc.type = n.type;
      osc.frequency.setValueAtTime(n.f, t0);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(peak, t0 + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, t1);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(t0);
      osc.stop(t1 + 0.02);
    }
  } catch {
    // Never let a sound break the app.
  }
}
