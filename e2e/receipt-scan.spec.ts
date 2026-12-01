import path from "node:path";
import { fileURLToPath } from "node:url";
import { test, expect } from "@playwright/test";

/**
 * Scans a real spike receipt image and expects it to count as a meal.
 *
 * R001 (normal burger) is read fully correctly by the golden test. Its printed purchase time is
 * "Nov 26, 2026 6:00 PM", which is long past the 48 hour age window on a real clock. So the page
 * clock is pinned to one hour later (7:00 PM), the time the spike used when it drew the receipt.
 * The timezone is pinned to UTC so the printed time, which has no zone, is read the same everywhere.
 */
const HERE = path.dirname(fileURLToPath(import.meta.url));
const RECEIPT_IMAGE = path.resolve(HERE, "../spikes/receipts/output/R001-normal-burger.png");
const NOW = "2026-11-26T19:00:00Z";

test.use({ timezoneId: "UTC" });

test("scans a receipt photo and counts it as a meal", async ({ page }) => {
  await page.clock.setFixedTime(new Date(NOW));

  await page.goto("/?nosplash");
  await page.getByTestId("pick-hangori").click();
  await expect(page.getByTestId("companion-home")).toBeVisible({ timeout: 10_000 });
  await page.getByTestId("nav-feed").click();

  // Scanning is on by default, so the scan control is there without touching Settings.
  await expect(page.getByTestId("scan-control")).toBeAttached();
  await page.getByTestId("scan-control").setInputFiles(RECEIPT_IMAGE);

  // OCR runs in the browser. The first read loads the OCR files, so allow extra time.
  const result = page.getByTestId("feed-result");
  await expect(result).toBeVisible({ timeout: 60_000 });
  await expect(result).toHaveAttribute("data-outcome", "counted");
  await expect(result).toHaveAttribute("data-code", "counted");
  await expect(page.getByTestId("feed-xp")).toContainText("+10 XP");
});
