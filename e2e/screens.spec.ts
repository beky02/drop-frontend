import { expect, test } from "@playwright/test";
import { LOCALES, ROUTES, slugFor, titleFor, urlFor } from "./routes";

// `pnpm screens [--grep <name>]` → e2e/screenshots/<screen>-<state>-<am|en>.png at 360 × 800.
// Tasks add a test per frame and state; F01a only has the placeholders.
for (const locale of LOCALES) {
  for (const route of ROUTES) {
    const name = `${slugFor(route)}-placeholder-${locale}`;
    test(name, async ({ page }) => {
      await page.addInitScript(
        (value) => window.localStorage.setItem("drop.locale", value),
        locale,
      );
      await page.goto(urlFor(route));
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(titleFor(route, locale));
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: `e2e/screenshots/${name}.png` });
    });
  }
}
