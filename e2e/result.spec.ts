import { checkScreen } from "./check-screen";
import { screenUse, test } from "./fixtures";
import { RESULT_STATES, reachResultState } from "./result";
import { LOCALES } from "./routes";

// G4, the result V2 (F29a AC1): every state, in en and am, each ending in checkScreen() at 360 × 800.
for (const locale of LOCALES) {
  test.describe(`result in ${locale}`, () => {
    test.use(screenUse(locale));
    for (const state of RESULT_STATES) {
      test(`result-${state}-${locale}`, async ({ page }, testInfo) => {
        await reachResultState(page, locale, state);
        await checkScreen(page, testInfo, { name: `result-${state}`, locale });
      });
    }
  });
}
