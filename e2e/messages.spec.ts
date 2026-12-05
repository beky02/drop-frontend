import { expect, test, type Page } from "@playwright/test";
import {
  LOCALES,
  MESSAGES,
  ROUTES,
  presetLocale,
  expectSignInSheet,
  isOldSignInPage,
  redirectFor,
  titleFor,
  urlFor,
  userFor,
} from "./routes";

// Each page loads its own copy (F21d): the root has only `common`, `session` and `states`, each page.tsx adds its
// namespaces with <WithMessages>. A namespace a page leaves out shows its raw key and logs use-intl's MISSING_MESSAGE
// (`console.error`, in production builds too). Every route and the 404 page, in both languages. Later states are
// covered by the strict Detail and room test mounts (apps/miniapp/src/test/{detail,live-room}.tsx) and each screen's
// own e2e spec.

/** Every MISSING_MESSAGE the page logs from now on. */
function missingMessages(page: Page): string[] {
  const missing: string[] = [];
  page.on("console", (message) => {
    if (message.text().includes("MISSING_MESSAGE")) missing.push(message.text());
  });
  page.on("pageerror", (error) => {
    if (error.message.includes("MISSING_MESSAGE")) missing.push(error.message);
  });
  return missing;
}

for (const locale of LOCALES) {
  test.describe(`each page's copy in ${locale}`, () => {
    for (const route of ROUTES) {
      test(`${route.path} loads its copy`, async ({ page }) => {
        const missing = missingMessages(page);
        await presetLocale(page, locale, userFor(route));
        await page.goto(urlFor(route));
        const redirect = redirectFor(route);
        // Phase 1 sends this route elsewhere (F34b): the page it lands on loads its copy. An old sign-in page opens the
        // sign-in sheet over Home, whose copy loads with it (F79).
        if (isOldSignInPage(route)) await expectSignInSheet(page, locale);
        else if (redirect) await expect(page).toHaveURL(new RegExp(`${redirect}$`));
        else
          await expect(page.getByRole("heading", { level: 1 })).toHaveText(titleFor(route, locale));
        await expect(page.locator("html")).toHaveAttribute("lang", locale);
        await page.waitForLoadState("networkidle");
        expect(missing).toEqual([]);
      });
    }

    test("the 404 page loads its copy", async ({ page }) => {
      const missing = missingMessages(page);
      await presetLocale(page, locale);
      await page.goto("/no-such-screen/");
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        MESSAGES[locale].notFound.title,
      );
      await expect(page.getByRole("link", { name: MESSAGES[locale].notFound.home })).toBeVisible();
      expect(missing).toEqual([]);
    });
  });
}
