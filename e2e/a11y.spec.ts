import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { ROUTES, titleFor, urlFor } from "./routes";

const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

test.describe("accessibility (axe)", () => {
  for (const route of ROUTES) {
    test(`${route.path} has no axe violations`, async ({ page }) => {
      await page.goto(urlFor(route));
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(titleFor(route, "am"));
      const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
      expect(violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`)).toEqual([]);
    });
  }
});
