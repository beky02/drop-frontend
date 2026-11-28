import { checkScreen } from "./check-screen";
import { screenUse, test } from "./fixtures";
import { LOCALES } from "./routes";
import { WINNERS_STATES, reachWinnersState } from "./winners";

// G3, Winners (F31a AC5): every state, in en and am, each ending in checkScreen() at 360 × 800.
for (const locale of LOCALES) {
  test.describe(`winners in ${locale}`, () => {
    test.use(screenUse(locale));
    for (const state of WINNERS_STATES) {
      test(`winners-${state}-${locale}`, async ({ page }, testInfo) => {
        await reachWinnersState(page, locale, state);
        await checkScreen(page, testInfo, { name: `winners-${state}`, locale });
      });
    }
  });
}
