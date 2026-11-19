import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { LOCALES, ROUTES, WCAG, titleFor, urlFor } from "./routes";

test.describe("accessibility (axe)", () => {
  for (const locale of LOCALES) {
    for (const route of ROUTES) {
      test(`${route.path} has no axe violations in ${locale}`, async ({ page }) => {
        await page.addInitScript(
          (value) => window.localStorage.setItem("drop.locale", value),
          locale,
        );
        await page.goto(urlFor(route));
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(titleFor(route, locale));
        await expect(page.locator("html")).toHaveAttribute("lang", locale);
        const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
        expect(violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`)).toEqual([]);
      });
    }
  }
});
