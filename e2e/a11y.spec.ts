import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const SETTINGS_KEY = "hangori:device-settings:v1";
const skins = ["comic", "spooky", "daylight"] as const;
const skies = ["day", "night"] as const;

const screens = [
  { name: "Companion", route: "/?nosplash" },
  { name: "Deals", route: "/deals?nosplash" },
  { name: "Feed", route: "/feed?nosplash" },
  { name: "Savings", route: "/savings?nosplash" },
  { name: "Settings", route: "/settings?nosplash" },
  { name: "Splash", route: "/" },
];

for (const skin of skins) {
  for (const sky of skies) {
    for (const { name, route } of screens) {
      test(`a11y: ${name} (${skin} skin, ${sky} sky) has no axe violations`, async ({ page }) => {
        // Sound and music off so no audio runs; sky pinned so results are deterministic.
        await page.addInitScript(
          ([key, value]) => localStorage.setItem(key, value),
          [SETTINGS_KEY, JSON.stringify({ skin, sky, soundOn: false, musicOn: false })],
        );
        await page.goto(route);
        await expect(page.locator("html")).toHaveAttribute("data-skin", skin);
        await page.locator("main, [role=dialog], button").first().waitFor();
        // Let entrance animations settle so colors are not mid-transition.
        await page.waitForTimeout(600);
        const results = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .analyze();
        const summary = results.violations.map((v) => ({
          id: v.id,
          impact: v.impact,
          nodes: v.nodes.slice(0, 5).map((n) => `${n.target.join(" ")} :: ${n.any[0]?.message ?? n.failureSummary}`),
        }));
        expect(summary).toEqual([]);
      });
    }
  }
}
