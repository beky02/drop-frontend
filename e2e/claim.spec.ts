import { OWN_PHONE } from "../packages/api/src/mocks/fixtures";
import { checkScreen } from "./check-screen";
import { CLAIM_STATES, SHOWS_OWN_NUMBER, reachClaimState } from "./claim";
import { screenUse, test } from "./fixtures";
import { LOCALES } from "./routes";

// H4–H6, G7 and the claim's other states (F32b AC 2): every state, in en and am, at 360×800. H4 and H5 show the user's own
// full number: the only screens allowed to (CLAUDE.md rule 9), so only their states pass `ownPhone`; any full number
// on another screen fails the check.
for (const locale of LOCALES) {
  test.describe(`claim in ${locale}`, () => {
    test.use(screenUse(locale));
    for (const state of CLAIM_STATES) {
      test(`claim-${state}-${locale}`, async ({ page }, testInfo) => {
        await reachClaimState(page, locale, state);
        await checkScreen(page, testInfo, {
          name: `claim-${state}`,
          locale,
          ...(SHOWS_OWN_NUMBER(state) ? { ownPhone: OWN_PHONE } : {}),
        });
      });
    }
  });
}
