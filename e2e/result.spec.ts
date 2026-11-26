import { checkScreen } from "./check-screen";
import { screenUse, test } from "./fixtures";
import { RESULT_STATES, reachResultState } from "./result";
import { LOCALES } from "./routes";

// D1–D4, the result screen (F08a): every state, in en and am (F20e). "celebration" is D1 with its confetti held
// mid-fall in en; am runs with reduced motion, where D1 has no confetti (the helper asserts it).
for (const locale of LOCALES) {
  test.describe(`result in ${locale}`, () => {
    test.use(screenUse(locale));
    for (const state of RESULT_STATES) {
      test(`result-${state}-${locale}`, async ({ page }, testInfo) => {
        await reachResultState(page, locale, state);
        await checkScreen(page, testInfo, {
          name: `result-${state}`,
          locale,
          animations: state === "celebration" ? "allow" : "disabled",
        });
      });
    }
  });
}
