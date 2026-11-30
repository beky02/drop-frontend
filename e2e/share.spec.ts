import { codeOf } from "./codes";
import { expect } from "@playwright/test";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { checkScreen } from "./check-screen";
import { screenUse, test } from "./fixtures";
import { LOCALES, MESSAGES, presetLocale } from "./routes";
import { SHARE_STATES, reachShareState } from "./share";

// G6, the share sheet (F31b; F31 AC 5): every state, in en and am, each ending in checkScreen() at 360 × 800; and Back
// closes the sheet with the focus back on Share.
for (const locale of LOCALES) {
  test.describe(`share sheet in ${locale}`, () => {
    test.use(screenUse(locale));
    for (const state of SHARE_STATES) {
      test(`share-${state}-${locale}`, async ({ page }, testInfo) => {
        await reachShareState(page, locale, state);
        await checkScreen(page, testInfo, { name: `share-${state}`, locale });
      });
    }
  });
}

test.describe("share sheet: open and close", () => {
  test.use(screenUse("en"));
  test("Share opens it at ?sheet=share; Back (Escape) closes it and the focus is on Share again", async ({
    page,
  }) => {
    const copy = MESSAGES.en;
    await presetLocale(page, "en");
    await page.goto(`/drop/?code=${codeOf(FIXTURE_IDS.lgTv)}`);
    const share = page.getByRole("button", { name: copy.detail.share });
    await share.click();
    const sheet = page.getByRole("dialog", { name: copy.share.title });
    await expect(sheet).toBeVisible();
    await expect(page).toHaveURL(/[?&]sheet=share/);
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    await expect(page).not.toHaveURL(/sheet=share/);
    await expect(share).toBeFocused();
  });
});
