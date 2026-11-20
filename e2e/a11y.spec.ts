import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { LOCALES, MESSAGES, ROUTES, WCAG, presetLocale, titleFor, urlFor } from "./routes";

test.describe("accessibility (axe)", () => {
  for (const locale of LOCALES) {
    for (const route of ROUTES) {
      test(`${route.path} has no axe violations in ${locale}`, async ({ page }) => {
        await presetLocale(page, locale);
        await page.goto(urlFor(route));
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(titleFor(route, locale));
        await expect(page.locator("html")).toHaveAttribute("lang", locale);
        const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
        expect(violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`)).toEqual([]);
      });
    }
  }

  // F02b: the sign-in error state (generic and offline) in both languages.
  for (const locale of LOCALES) {
    for (const scenario of ["auth:UNAUTHENTICATED", "auth:NETWORK"]) {
      test(`the sign-in error (${scenario}) has no axe violations in ${locale}`, async ({
        page,
      }) => {
        await presetLocale(page, locale);
        await page.addInitScript(
          (value) => window.sessionStorage.setItem("drop.mocks", JSON.stringify([value])),
          scenario,
        );
        await page.goto("/");
        await expect(
          page.getByRole("button", { name: MESSAGES[locale].common.tryAgain }),
        ).toBeVisible();
        await expect(page.locator("html")).toHaveAttribute("lang", locale);
        const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
        expect(violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`)).toEqual([]);
      });
    }
  }
});
