import { checkScreen } from "./check-screen";
import { screenUse, test } from "./fixtures";
import { LOCALES } from "./routes";
import { LIMITS_STATES, reachLimitsState } from "./settings";

// F5 My limits with G6 (F10a): every state, in en and am (F20e). F2 Settings went with F30a (Me: e2e/me.spec.ts).
for (const locale of LOCALES) {
  test.describe(`My limits in ${locale}`, () => {
    test.use(screenUse(locale));
    for (const state of LIMITS_STATES) {
      test(`limits-${state}-${locale}`, async ({ page }, testInfo) => {
        await reachLimitsState(page, locale, state);
        await checkScreen(page, testInfo, { name: `limits-${state}`, locale });
      });
    }
  });
}
