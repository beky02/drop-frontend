import { expect } from "@playwright/test";
import type {} from "../packages/api/src/mocks/browser";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { checkScreen } from "./check-screen";
import { codeOf } from "./codes";
import {
  DETAIL_STATES,
  JOINED_STATES,
  JOIN_STATES,
  reachDetailState,
  reachJoinState,
  reachJoinedState,
} from "./detail";
import { screenUse, test } from "./fixtures";
import { LOCALES, MESSAGES, presetLocale } from "./routes";
import { holdRequests } from "./welcome";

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

// F54 (0.13.32, B25): C2, the join sheet on a drop an admin moved — "Moved from …" and the carry-over if it moves again
// (`join.sheet.moved`), the drop moved in the mock while Detail's read is held.
for (const locale of LOCALES) {
  test.describe(`the join sheet on a moved drop in ${locale} (F54)`, () => {
    test.use(screenUse(locale));
    test(`join-moved-${locale}`, async ({ page }, testInfo) => {
      const { lgTv } = FIXTURE_IDS;
      await presetLocale(page, locale);
      const read = await holdRequests(page, `/drops/by-code/${codeOf(lgTv)}`);
      await page.goto(`/drop/?code=${codeOf(lgTv)}&sheet=join`);
      await read.held();
      await page.evaluate((id) => {
        const tv = window.__dropMocks!.db.drops[id]!;
        tv.postponedFromStartAt = new Date(Date.parse(tv.startAt) - 86_400_000).toISOString();
      }, lgTv);
      await read.release();
      const sheet = page.getByRole("dialog");
      // By the line's tail, inside the sheet (in Amharic the head is one letter: review Q2).
      await expect(sheet).toContainText(
        MESSAGES[locale].join.sheet.moved.split("{from}")[1]!.trim(),
      );
      await page.waitForFunction(() => [...document.images].every((image) => image.complete));
      await checkScreen(page, testInfo, { name: "join-moved", locale });
    });
  });
}
