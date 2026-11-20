import { expect, test } from "@playwright/test";
import { LOCALES, MESSAGES, ROUTES, presetLocale, slugFor, titleFor, urlFor } from "./routes";

// `pnpm screens [--grep <name>]` → e2e/screenshots/<screen>-<state>-<am|en>.png at 360 × 800.
// Tasks add a test per frame and state; F01a only has the placeholders.
for (const locale of LOCALES) {
  for (const route of ROUTES) {
    const name = `${slugFor(route)}-placeholder-${locale}`;
    test(name, async ({ page }) => {
      await presetLocale(page, locale);
      await page.goto(urlFor(route));
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(titleFor(route, locale));
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: `e2e/screenshots/${name}.png` });
    });
  }
}

// F02b: a sign-in that fails shows G3's copy offline, the generic error otherwise, with "Try again".
const SIGN_IN_ERRORS = [
  { state: "offline", scenario: "auth:NETWORK", title: "offTitle" },
  { state: "error", scenario: "auth:UNAUTHENTICATED", title: "errorTitle" },
] as const;
for (const locale of LOCALES) {
  for (const { state, scenario, title } of SIGN_IN_ERRORS) {
    const name = `session-${state}-${locale}`;
    test(name, async ({ page }) => {
      await presetLocale(page, locale);
      await page.addInitScript(
        (value) => window.sessionStorage.setItem("drop.mocks", JSON.stringify([value])),
        scenario,
      );
      await page.goto("/");
      const copy = MESSAGES[locale];
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        title === "offTitle" ? copy.states.offTitle : copy.session.errorTitle,
      );
      await expect(page.getByRole("button", { name: copy.common.tryAgain })).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: `e2e/screenshots/${name}.png` });
    });
  }
}
