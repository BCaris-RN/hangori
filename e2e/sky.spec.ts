import { test, expect, type Page } from "@playwright/test";

const SETTINGS_KEY = "hangori:device-settings:v1";
const skins = ["comic", "spooky", "daylight"] as const;

/** Decode a PNG in the page (no extra packages) and return max minus min brightness. */
async function brightnessRange(page: Page, png: Buffer): Promise<{ min: number; max: number }> {
  const dataUrl = `data:image/png;base64,${png.toString("base64")}`;
  return page.evaluate(async (url) => {
    const img = new Image();
    img.src = url;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(img, 0, 0);
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    let min = 255;
    let max = 0;
    for (let i = 0; i < data.length; i += 4) {
      const b = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      if (b < min) min = b;
      if (b > max) max = b;
    }
    return { min, max };
  }, dataUrl);
}

for (const skin of skins) {
  for (const [sky, testId] of [
    ["night", "sky-moon"],
    ["day", "sky-sun"],
  ] as const) {
    test(`sky: ${testId} is drawn (${skin} skin, ${sky} sky) and body is transparent`, async ({ page }) => {
      await page.addInitScript(
        ([key, value]) => localStorage.setItem(key, value),
        [SETTINGS_KEY, JSON.stringify({ skin, sky, soundOn: false, musicOn: false })],
      );
      await page.goto("/?nosplash");
      await expect(page.locator("html")).toHaveAttribute("data-skin", skin);

      await expect(page.locator("body")).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");

      const body = page.getByTestId(testId);
      await expect(body).toBeVisible();
      // Let the sky layers finish fading in.
      await expect(body).toHaveCSS("opacity", "1");
      const box = await body.boundingBox();
      expect(box).not.toBeNull();
      const png = await page.screenshot({ clip: box!, animations: "disabled" });
      const { min, max } = await brightnessRange(page, png);
      console.log(`${skin}/${sky}/${testId}: min=${min.toFixed(1)} max=${max.toFixed(1)} range=${(max - min).toFixed(1)}`);
      expect(max - min).toBeGreaterThan(60);
    });
  }
}
