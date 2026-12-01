import { getAudioContext } from "./sfx";

/**
 * Background chiptune: an original 4-bar loop in A harmonic minor.
 * Two melodic voices (square lead, triangle bass) plus synthesized
 * kick and hat. Everything is oscillators and a generated noise buffer.
 */

const STEPS_PER_BAR = 8;
const BARS = 4;
const LOOP_STEPS = STEPS_PER_BAR * BARS;
const STEP_SECONDS = 0.3; // eighth notes at 100 bpm

/** How far ahead of the clock notes are scheduled, and how often we check. */
const LOOKAHEAD_SECONDS = 0.2;
const TICK_MS = 50;

/** Ceiling so a 100% music volume stays well under the effects. */
const MUSIC_CEILING = 0.18;

// MIDI note numbers. null is a rest. A4 = 69.
const LEAD: Array<number | null> = [
  69, null, 72, null, 76, null, 75, 76,
  74, null, 72, null, 69, null, null, null,
  65, null, 69, null, 72, null, 71, 72,
  68, null, 71, null, 76, null, null, null,
];

// Bass root per bar: A, D, F, E.
const BASS_ROOTS = [45, 38, 41, 40];

const midiToHz = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);

let master: GainNode | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
let nextStepTime = 0;
let stepIndex = 0;
let volume = 0.5;
let noiseBuffer: AudioBuffer | null = null;
const live = new Set<AudioScheduledSourceNode>();

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

function track(src: AudioScheduledSourceNode): void {
  live.add(src);
  src.onended = () => {
    live.delete(src);
  };
}

function tone(
  c: AudioContext,
  out: AudioNode,
  hz: number,
  at: number,
  dur: number,
  type: OscillatorType,
  peak: number,
): void {
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(hz, at);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.linearRampToValueAtTime(peak, at + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  osc.connect(g);
  g.connect(out);
  track(osc);
  osc.start(at);
  osc.stop(at + dur + 0.02);
}

function kick(c: AudioContext, out: AudioNode, at: number): void {
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(140, at);
  osc.frequency.exponentialRampToValueAtTime(40, at + 0.12);
  g.gain.setValueAtTime(0.5, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + 0.14);
  osc.connect(g);
  g.connect(out);
  track(osc);
  osc.start(at);
  osc.stop(at + 0.16);
}

function getNoise(c: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === c.sampleRate) return noiseBuffer;
  const length = Math.floor(c.sampleRate * 0.1);
  const buf = c.createBuffer(1, length, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  noiseBuffer = buf;
  return buf;
}

function hat(c: AudioContext, out: AudioNode, at: number): void {
  const src = c.createBufferSource();
  const filter = c.createBiquadFilter();
  const g = c.createGain();
  src.buffer = getNoise(c);
  filter.type = "highpass";
  filter.frequency.setValueAtTime(6000, at);
  g.gain.setValueAtTime(0.18, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + 0.05);
  src.connect(filter);
  filter.connect(g);
  g.connect(out);
  track(src);
  src.start(at);
  src.stop(at + 0.06);
}

function scheduleStep(c: AudioContext, out: AudioNode, step: number, at: number): void {
  const inBar = step % STEPS_PER_BAR;
  const bar = Math.floor(step / STEPS_PER_BAR);

  const lead = LEAD[step];
  if (lead !== null && lead !== undefined) {
    tone(c, out, midiToHz(lead), at, STEP_SECONDS * 1.6, "square", 0.3);
  }

  const root = BASS_ROOTS[bar] ?? 45;
  if (inBar === 0 || inBar === 4) {
    tone(c, out, midiToHz(root), at, STEP_SECONDS * 1.8, "triangle", 0.6);
  } else if (inBar === 2 || inBar === 6) {
    tone(c, out, midiToHz(root + 7), at, STEP_SECONDS * 0.9, "triangle", 0.4);
  }

  if (inBar === 0 || inBar === 4) kick(c, out, at);
  if (inBar % 2 === 1) hat(c, out, at);
}

function pump(): void {
  const c = getAudioContext();
  if (!c || !master) return;
  try {
    if (c.state === "running") {
      while (nextStepTime < c.currentTime + LOOKAHEAD_SECONDS) {
        scheduleStep(c, master, stepIndex, nextStepTime);
        nextStepTime += STEP_SECONDS;
        stepIndex = (stepIndex + 1) % LOOP_STEPS;
      }
    } else {
      // Context suspended (e.g. page hidden): keep the loop position in step with the clock.
      nextStepTime = Math.max(nextStepTime, c.currentTime);
    }
  } catch {
    // Never let music break the app.
  }
  timer = setTimeout(pump, TICK_MS);
}

export function startMusic(vol: number): void {
  volume = clamp01(vol);
  if (master) {
    setMusicVolume(volume);
    return;
  }
  try {
    const c = getAudioContext();
    if (!c || c.state !== "running") return;
    master = c.createGain();
    master.gain.setValueAtTime(volume * MUSIC_CEILING, c.currentTime);
    master.connect(c.destination);
    stepIndex = 0;
    nextStepTime = c.currentTime + 0.05;
    pump();
  } catch {
    master = null;
  }
}

export function stopMusic(): void {
  if (timer !== null) {
    clearTimeout(timer);
    timer = null;
  }
  for (const src of live) {
    try {
      src.stop();
    } catch {
      // Already stopped.
    }
  }
  live.clear();
  if (master) {
    try {
      master.disconnect();
    } catch {
      // Already disconnected.
    }
    master = null;
  }
}

export function setMusicVolume(vol: number): void {
  volume = clamp01(vol);
  const c = getAudioContext();
  if (!c || !master) return;
  try {
    master.gain.setTargetAtTime(volume * MUSIC_CEILING, c.currentTime, 0.02);
  } catch {
    // Ignore.
  }
}
