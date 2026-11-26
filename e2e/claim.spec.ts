import { OWN_PHONE } from "../packages/api/src/mocks/fixtures";
import { checkScreen } from "./check-screen";
import { CLAIM_STATES, reachClaimState } from "./claim";
import { screenUse, test } from "./fixtures";
import { LOCALES } from "./routes";

// E1–E3 and G7, the claim (F09): every state, in en and am (F20e). E2 ("we call you", DETAILS_CONFIRMED) shows the
// user's own number: the one screen here allowed to (CLAUDE.md rule 9), so only its test passes `ownPhone`.
for (const locale of LOCALES) {
  test.describe(`claim in ${locale}`, () => {
    test.use(screenUse(locale));
    for (const state of CLAIM_STATES) {
      test(`claim-${state}-${locale}`, async ({ page }, testInfo) => {
        await reachClaimState(page, locale, state);
        await checkScreen(page, testInfo, {
          name: `claim-${state}`,
          locale,
          ...(state === "we-call" ? { ownPhone: OWN_PHONE } : {}),
        });
      });
    }
  });
}
