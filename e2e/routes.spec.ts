import { checkScreen } from "./check-screen";
import { expect, screenUse, test } from "./fixtures";
import { LOCALES, ROUTES, presetLocale, slugFor, titleFor, urlFor, userFor } from "./routes";

// Every row of ROUTES (F20e), opened by its URL as a user would (`?id=demo-drop` where the route reads one), in en and
// am: a placeholder is `<slug>-placeholder`, a built screen's first view `route-<slug>`. A new row (F21c's placeholders)
// joins with no edit here; each area's own spec reaches its states.
for (const locale of LOCALES) {
  test.describe(`every route in ${locale}`, () => {
    test.use(screenUse(locale));
    for (const route of ROUTES) {
      const name =
        "headingKey" in route ? `route-${slugFor(route)}` : `${slugFor(route)}-placeholder`;
      test(`${name}-${locale}`, async ({ page }, testInfo) => {
        await presetLocale(page, locale, userFor(route));
        await page.goto(urlFor(route));
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(titleFor(route, locale));
        await checkScreen(page, testInfo, { name, locale });
      });
    }
  });
}
