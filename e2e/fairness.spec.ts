import { checkScreen } from "./check-screen";
import { FAIRNESS_STATES, HOW_STATES, reachFairnessState, reachHow } from "./fairness";
import { screenUse, test } from "./fixtures";
import { LOCALES } from "./routes";

// F3 How it works and F4 Fairness (F10b): every state, in en and am (F20e).
for (const locale of LOCALES) {
  test.describe(`How it works and Fairness in ${locale}`, () => {
    test.use(screenUse(locale));
    for (const state of HOW_STATES) {
      test(`how-${state}-${locale}`, async ({ page }, testInfo) => {
        await reachHow(page, locale, state);
        await checkScreen(page, testInfo, { name: `how-${state}`, locale });
      });
    }
    for (const state of FAIRNESS_STATES) {
      test(`fairness-${state}-${locale}`, async ({ page }, testInfo) => {
        await reachFairnessState(page, locale, state);
        await checkScreen(page, testInfo, { name: `fairness-${state}`, locale });
      });
    }
  });
}
