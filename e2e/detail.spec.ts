import { checkScreen } from "./check-screen";
import { DETAIL_STATES, JOIN_STATES, reachDetailState, reachJoinState } from "./detail";
import { screenUse, test } from "./fixtures";
import { LOCALES } from "./routes";

// A3 Detail, A4, A4b, the Joined sheet, G4, G5 and the join's pages (F04b): every state, in en and am (F20e).
for (const locale of LOCALES) {
  test.describe(`Detail and join in ${locale}`, () => {
    test.use(screenUse(locale));
    for (const state of DETAIL_STATES) {
      test(`detail-${state}-${locale}`, async ({ page }, testInfo) => {
        await reachDetailState(page, locale, state);
        await checkScreen(page, testInfo, { name: `detail-${state}`, locale });
      });
    }
    for (const state of JOIN_STATES) {
      test(`join-${state}-${locale}`, async ({ page }, testInfo) => {
        await reachJoinState(page, locale, state);
        await checkScreen(page, testInfo, { name: `join-${state}`, locale });
      });
    }
  });
}
