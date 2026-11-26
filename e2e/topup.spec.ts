import { checkScreen } from "./check-screen";
import { screenUse, test } from "./fixtures";
import { LOCALES } from "./routes";
import { TOPUP_STATES, reachTopupState } from "./topup";

// B2–B4 and G4, the top-up sheet over B1 (F07b): every state, in en and am (F20e).
for (const locale of LOCALES) {
  test.describe(`top-up in ${locale}`, () => {
    test.use(screenUse(locale));
    for (const state of TOPUP_STATES) {
      test(`topup-${state}-${locale}`, async ({ page, request }, testInfo) => {
        await reachTopupState(page, request, testInfo, locale, state);
        await checkScreen(page, testInfo, { name: `topup-${state}`, locale });
      });
    }
  });
}
