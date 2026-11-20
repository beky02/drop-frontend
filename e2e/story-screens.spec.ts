import { test } from "@playwright/test";
import { LOCALES } from "./routes";
import { designSystemStories, openStory, shotName } from "./stories";

// `pnpm screens [--grep DesignSystem]` → e2e/screenshots/DesignSystem-<component>-<state>-<am|en>.png at 360 × 800,
// one per story, to look at next to the design-system boards (or design-spec §2–§3 until they are exported).
for (const story of designSystemStories()) {
  for (const locale of LOCALES) {
    const name = `${shotName(story)}-${locale}`;
    test(name, async ({ page }) => {
      await openStory(page, story, locale);
      await page.screenshot({
        path: `e2e/screenshots/${name}.png`,
        animations: "disabled",
        fullPage: true,
      });
    });
  }
}
