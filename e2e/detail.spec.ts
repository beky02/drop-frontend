import { expect } from "@playwright/test";
import { checkScreen } from "./check-screen";
import {
  DETAIL_STATES,
  JOINED_STATES,
  JOIN_STATES,
  reachDetailState,
  reachJoinState,
  reachJoinedState,
} from "./detail";
import { screenUse, test } from "./fixtures";
import { LOCALES, MESSAGES } from "./routes";

// V2 Detail (C1), C1b and C2 (F27b), C4 You're in (F27c): every state in en and am at 360×800 (F27 AC 1), and the Sheet's
// focus trap, Escape and focus return in a real browser on C1b and C2 (AC 10; F20f, dropped, never built one).
for (const locale of LOCALES) {
  test.describe(`Detail and join in ${locale}`, () => {
    test.use(screenUse(locale));
    for (const state of DETAIL_STATES) {
      test(`detail-${state}-${locale}`, async ({ page, request }, testInfo) => {
        await reachDetailState(page, locale, state, { request, testInfo });
        await checkScreen(page, testInfo, { name: `detail-${state}`, locale });
      });
    }
    for (const state of JOIN_STATES) {
      test(`join-${state}-${locale}`, async ({ page, request }, testInfo) => {
        await reachJoinState(page, locale, state, { request, testInfo });
        await checkScreen(page, testInfo, { name: `join-${state}`, locale });
      });
    }
    for (const state of JOINED_STATES) {
      test(`joined-${state}-${locale}`, async ({ page, request }, testInfo) => {
        await reachJoinedState(page, locale, state, { request, testInfo });
        await checkScreen(page, testInfo, { name: `joined-${state}`, locale });
      });
    }

    test(`the Sheet holds focus, closes on Escape and gives focus back (C1b, C2) in ${locale}`, async ({
      page,
      request,
    }, testInfo) => {
      const copy = MESSAGES[locale];
      await reachDetailState(page, locale, "enough", { request, testInfo });
      for (const opener of [
        page.getByRole("button", { name: new RegExp(copy.dropDetail.seePrices) }),
        page.getByRole("button", { name: copy.dropDetail.join.replace("{entry}", "ETB 10") }),
      ]) {
        await opener.click();
        const sheet = page.getByRole("dialog");
        await expect(sheet).toBeVisible();
        // Focus starts inside, and Tab never leaves the sheet.
        for (let i = 0; i < 8; i++) {
          expect(await sheet.evaluate((dialog) => dialog.contains(document.activeElement))).toBe(
            true,
          );
          await page.keyboard.press("Tab");
        }
        await page.keyboard.press("Escape");
        await expect(sheet).toBeHidden();
        await expect(opener).toBeFocused();
      }
    });
  });
}
