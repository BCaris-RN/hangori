import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";

vi.mock("@/app/ProfileProvider", () => ({
  useProfile: () => ({
    demo: false,
    halloween: false,
    scanEnabled: false,
    loadDemoDen: vi.fn(),
    reset: vi.fn(),
    setHalloween: vi.fn(),
    setScanEnabled: vi.fn(),
  }),
}));

const nav = navigator as unknown as { vibrate?: unknown };

async function freshHaptics() {
  vi.resetModules();
  return import("./haptics");
}

afterEach(() => {
  cleanup();
  delete nav.vibrate;
  vi.resetModules();
});

describe("haptics", () => {
  it("makes no vibrate call while hapticsOn is false", async () => {
    const spy = vi.fn();
    nav.vibrate = spy;
    const { vibrate } = await freshHaptics();
    vibrate("eat", { hapticsOn: false });
    expect(spy).not.toHaveBeenCalled();
  });

  it("vibrates when on and supported (mock is live)", async () => {
    const spy = vi.fn();
    nav.vibrate = spy;
    const { vibrate, HAPTIC_SUPPORTED } = await freshHaptics();
    vibrate("levelup", { hapticsOn: true });
    expect(HAPTIC_SUPPORTED).toBe(true);
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it("does nothing and does not throw when vibrate is unsupported", async () => {
    delete nav.vibrate;
    const { vibrate, HAPTIC_SUPPORTED } = await freshHaptics();
    expect(HAPTIC_SUPPORTED).toBe(false);
    expect(() => vibrate("tap", { hapticsOn: true })).not.toThrow();
  });
});

describe("Settings screen haptics row", () => {
  it("shows 'Not supported on this device' when vibrate is absent", async () => {
    delete nav.vibrate;
    vi.resetModules();
    const { default: SettingsScreen } = await import("@/features/settings/SettingsScreen");
    render(<SettingsScreen />);
    expect(screen.getByTestId("haptics-unsupported").textContent).toContain("Not supported on this device");
    expect(screen.queryByTestId("haptics-toggle")).toBeNull();
  });

  it("shows the toggle when vibrate exists", async () => {
    nav.vibrate = vi.fn();
    vi.resetModules();
    const { default: SettingsScreen } = await import("@/features/settings/SettingsScreen");
    render(<SettingsScreen />);
    expect(screen.getByTestId("haptics-toggle")).toBeTruthy();
    expect(screen.queryByTestId("haptics-unsupported")).toBeNull();
  });
});
