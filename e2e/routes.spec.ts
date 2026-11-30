import { checkScreen } from "./check-screen";
import { expect, screenUse, test } from "./fixtures";
import {
  LOCALES,
  ROUTES,
  presetLocale,
  landsOn,
  redirectFor,
  slugFor,
  titleFor,
  urlFor,
  userFor,
} from "./routes";

// Every row of ROUTES (F20e), opened by its URL as a user would (`?code=no-such-drop` where the route reads one), in en and
// am: a placeholder is `<slug>-placeholder`, a built screen's first view `route-<slug>`. A new row (F21c's placeholders)
// joins with no edit here. `route-<slug>` is checked as soon as its h1 shows, before its data settles (a skeleton or
// half-loaded photos may be on it): not a reviewed state. Each area's own spec reaches and settles its states.
for (const locale of LOCALES) {
  test.describe(`every route in ${locale}`, () => {
    test.use(screenUse(locale));
    for (const route of ROUTES) {
      const name =
        "headingKey" in route ? `route-${slugFor(route)}` : `${slugFor(route)}-placeholder`;
      test(`${name}-${locale}`, async ({ page }, testInfo) => {
        await presetLocale(page, locale, userFor(route));
        await page.goto(urlFor(route));
        const redirect = redirectFor(route);
        if (redirect) {
          // Phase 1 sends this route elsewhere (F34b): the redirect is its first view.
          await expect(page).toHaveURL(new RegExp(`${redirect}$`));
          return;
        }
        // `/signup` without its in-memory token lands on `/login` (F33).
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(
          titleFor(landsOn(route), locale),
        );
        await checkScreen(page, testInfo, { name, locale });
      });
    }
  });
}
