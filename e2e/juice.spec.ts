import { test, expect, type Page } from "@playwright/test";

/** Juice and Skins: splash, skins, comic callouts, and the Settings controls. */

const SETTINGS_KEY = "hangori:device-settings:v1";
const CALLOUT_BURSTS = /CHOMP!|LEVEL UP!|EVOLVED!/;

async function pickCompanion(page: Page) {
  await page.getByTestId("pick-hangori").click();
  await expect(page.getByTestId("companion-home")).toBeVisible({ timeout: 10_000 });
}

async function chooseSkin(page: Page, skin: "comic" | "spooky" | "daylight") {
  await page.getByTestId("nav-settings").click();
  await page.getByTestId(`skin-${skin}`).check();
  await expect(page.locator("html")).toHaveAttribute("data-skin", skin);
}

async function feedBurger(page: Page) {
  await page.getByTestId("nav-feed").click();
  await page.getByTestId("sample-burger").click();
  await expect(page.getByTestId("feed-result")).toHaveAttribute("data-code", "counted");
}

test("splash shows on a cold start, then a tap reveals the app", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("splash")).toBeVisible();
  await expect(page.getByTestId("splash")).toContainText("Tap to start");

  // The splash is an overlay on top of the app, so the app can't be clicked until it starts.
  await page.getByTestId("splash-start").click();
  await expect(page.getByTestId("splash")).toHaveCount(0);
  await expect(page.getByTestId("egg-picker")).toBeVisible();
});

test("?nosplash skips the splash", async ({ page }) => {
  await page.goto("/?nosplash");
  await expect(page.getByTestId("egg-picker")).toBeVisible();
  await expect(page.getByTestId("splash")).toHaveCount(0);
});

test("a new device starts in the Comic skin", async ({ page }) => {
  await page.goto("/?nosplash");
  await expect(page.locator("html")).toHaveAttribute("data-skin", "comic");
});

test("switching skins in Settings changes data-skin and survives a reload", async ({ page }) => {
  await page.goto("/settings?nosplash");
  await expect(page.getByTestId("screen-settings")).toBeVisible();

  for (const skin of ["spooky", "daylight", "comic"] as const) {
    await page.getByTestId(`skin-${skin}`).check();
    await expect(page.locator("html")).toHaveAttribute("data-skin", skin);
  }

  await page.getByTestId("skin-daylight").check();
  await expect(page.locator("html")).toHaveAttribute("data-skin", "daylight");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-skin", "daylight");
  await expect(page.getByTestId("skin-daylight")).toBeChecked();
});

test("a Comic callout shows after a counted meal and never blocks controls", async ({ page }) => {
  await page.goto("/?nosplash");
  await pickCompanion(page);
  await expect(page.locator("html")).toHaveAttribute("data-skin", "comic");

  await feedBurger(page);
  // The meal callout can be replaced by the level-up one after a moment, so accept any of them.
  await expect(page.getByTestId("callout-burst")).toHaveText(CALLOUT_BURSTS);
  await expect(page.getByTestId("callouts")).toHaveAttribute("aria-live", "polite");

  // Callouts ignore pointer events, so navigation still works while one is up.
  await expect(page.getByTestId("callout-burst")).toHaveCSS("pointer-events", "none");
  await page.getByTestId("nav-savings").click();
  await expect(page.getByTestId("savings-total")).toBeVisible();
});

for (const skin of ["spooky", "daylight"] as const) {
  test(`no callout appears under the ${skin} skin`, async ({ page }) => {
    await page.goto("/?nosplash");
    await pickCompanion(page);
    await chooseSkin(page, skin);

    await feedBurger(page);
    await expect(page.getByTestId("callouts")).toHaveCount(0);
    await expect(page.getByTestId("callout-burst")).toHaveCount(0);
    await expect(page.getByTestId("callout-bubble")).toHaveCount(0);
  });
}

test("Settings controls show their defaults", async ({ page }) => {
  await page.goto("/settings?nosplash");
  await expect(page.getByTestId("sound-toggle")).toBeChecked();
  await expect(page.getByTestId("music-toggle")).toBeChecked(); // music defaults to on
  await expect(page.getByTestId("sound-volume")).toHaveValue("0.6");
  await expect(page.getByTestId("music-volume")).toHaveValue("0.5");
  await expect(page.getByTestId("sky-auto")).toBeChecked();
  // Chromium has navigator.vibrate, so the toggle shows rather than the fallback text.
  await expect(page.getByTestId("haptics-toggle")).toBeVisible();
  await expect(page.getByTestId("haptics-toggle")).toBeChecked();
  await expect(page.getByTestId("haptics-unsupported")).toHaveCount(0);
});

test("Settings controls toggle and persist after a reload", async ({ page }) => {
  await page.goto("/settings?nosplash");

  await page.getByTestId("sound-toggle").uncheck();
  await page.getByTestId("music-toggle").uncheck();
  await page.getByTestId("haptics-toggle").uncheck();
  await page.getByTestId("sky-night").check();
  await page.getByTestId("sound-volume").fill("0.25");
  await page.getByTestId("music-volume").fill("0.8");

  await expect(page.getByTestId("sound-toggle")).not.toBeChecked();
  await expect(page.getByTestId("music-toggle")).not.toBeChecked();
  await expect(page.getByTestId("haptics-toggle")).not.toBeChecked();
  await expect(page.getByTestId("sky-night")).toBeChecked();

  const stored = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "{}"), SETTINGS_KEY);
  expect(stored).toMatchObject({
    soundOn: false,
    musicOn: false,
    hapticsOn: false,
    sky: "night",
    soundVolume: 0.25,
    musicVolume: 0.8,
  });

  await page.reload();
  await expect(page.getByTestId("sound-toggle")).not.toBeChecked();
  await expect(page.getByTestId("music-toggle")).not.toBeChecked();
  await expect(page.getByTestId("haptics-toggle")).not.toBeChecked();
  await expect(page.getByTestId("sky-night")).toBeChecked();
  await expect(page.getByTestId("sound-volume")).toHaveValue("0.25");
  await expect(page.getByTestId("music-volume")).toHaveValue("0.8");

  // And they switch back on.
  await page.getByTestId("sound-toggle").check();
  await page.getByTestId("music-toggle").check();
  await page.getByTestId("haptics-toggle").check();
  await page.getByTestId("sky-day").check();
  await expect(page.getByTestId("sound-toggle")).toBeChecked();
  await expect(page.getByTestId("music-toggle")).toBeChecked();
  await expect(page.getByTestId("haptics-toggle")).toBeChecked();
  await expect(page.getByTestId("sky-day")).toBeChecked();
});
