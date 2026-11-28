import { checkScreen } from "./check-screen";
import { BID_LOG_STATES, reachBidLogState } from "./bid-log";
import { screenUse, test } from "./fixtures";
import { LOCALES } from "./routes";

// G5, the bid log (F31a AC3): every state, in en and am, each ending in checkScreen() at 360 × 800.
for (const locale of LOCALES) {
  test.describe(`bid log in ${locale}`, () => {
    test.use(screenUse(locale));
    for (const state of BID_LOG_STATES) {
      test(`bid-log-${state}-${locale}`, async ({ page }, testInfo) => {
        await reachBidLogState(page, locale, state);
        await checkScreen(page, testInfo, { name: `bid-log-${state}`, locale });
      });
    }
  });
}
