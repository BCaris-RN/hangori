import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** Mocked Web Audio that counts the nodes the module creates. */
function installAudioContext(state: "running" | "suspended" = "running") {
  const created = { oscillators: 0, gains: 0 };
  class MockAudioContext {
    state = state;
    currentTime = 0;
    destination = {};
    createOscillator() {
      created.oscillators++;
      return {
        type: "square",
        frequency: { setValueAtTime: vi.fn() },
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      };
    }
    createGain() {
      created.gains++;
      return {
        gain: {
          setValueAtTime: vi.fn(),
          linearRampToValueAtTime: vi.fn(),
          exponentialRampToValueAtTime: vi.fn(),
        },
        connect: vi.fn(),
      };
    }
    resume() {
      this.state = "running";
      return Promise.resolve();
    }
  }
  (window as unknown as { AudioContext?: unknown }).AudioContext = MockAudioContext;
  return created;
}

async function freshSfx() {
  vi.resetModules();
  return import("./sfx");
}

describe("sfx", () => {
  beforeEach(() => {
    delete (window as unknown as { AudioContext?: unknown }).AudioContext;
    delete (window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext;
  });
  afterEach(() => {
    delete (window as unknown as { AudioContext?: unknown }).AudioContext;
  });

  it("creates no oscillator while soundOn is false", async () => {
    const created = installAudioContext();
    const sfx = await freshSfx();
    sfx.unlockAudio();
    expect(sfx.isAudioUnlocked()).toBe(true);
    for (const name of ["tap", "hatch", "chomp", "levelup", "evolve", "buzz"] as const) {
      sfx.playSfx(name, { soundOn: false, soundVolume: 1 });
    }
    expect(created.oscillators).toBe(0);
  });

  it("creates oscillators when soundOn is true (mock is live)", async () => {
    const created = installAudioContext();
    const sfx = await freshSfx();
    sfx.unlockAudio();
    sfx.playSfx("levelup", { soundOn: true, soundVolume: 0.6 });
    expect(created.oscillators).toBeGreaterThan(0);
  });

  it("does not throw when AudioContext is undefined", async () => {
    const sfx = await freshSfx();
    expect(() => sfx.unlockAudio()).not.toThrow();
    expect(() => sfx.playSfx("chomp", { soundOn: true, soundVolume: 1 })).not.toThrow();
    expect(sfx.getAudioContext()).toBeNull();
    expect(sfx.isAudioUnlocked()).toBe(false);
  });
});
