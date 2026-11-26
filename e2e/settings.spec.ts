import { checkScreen } from "./check-screen";
import { screenUse, test } from "./fixtures";
import { LOCALES } from "./routes";
import { LIMITS_STATES, SETTINGS_STATES, reachLimitsState, reachSettingsState } from "./settings";

// F2 Settings and F5 My limits with G6 (F10a): every state, in en and am (F20e).
for (const locale of LOCALES) {
  test.describe(`Settings and My limits in ${locale}`, () => {
    test.use(screenUse(locale));
    for (const state of SETTINGS_STATES) {
      test(`settings-${state}-${locale}`, async ({ page }, testInfo) => {
        await reachSettingsState(page, locale, state);
        await checkScreen(page, testInfo, { name: `settings-${state}`, locale });
      });
    }
    for (const state of LIMITS_STATES) {
      test(`limits-${state}-${locale}`, async ({ page }, testInfo) => {
        await reachLimitsState(page, locale, state);
        await checkScreen(page, testInfo, { name: `limits-${state}`, locale });
      });
    }
  });
}
