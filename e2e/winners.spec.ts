import type { Page } from "@playwright/test";
import type {} from "../packages/api/src/mocks/browser";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { checkScreen } from "./check-screen";
import { expect, screenUse, test } from "./fixtures";
import { LOCALES, MESSAGES, presetLocale } from "./routes";
import { holdRequests } from "./welcome";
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

/** The photos on screen painted (as `reachWinnersState`'s wait): a capture never shows an empty photo box. */
const photosShown = (page: Page) =>
  page.waitForFunction(() =>
    [...document.images]
      .filter((image) => image.getBoundingClientRect().top < window.innerHeight)
      .every((image) => image.complete && image.naturalWidth > 0),
  );

// F50 (0.13.30, request 022's B: "DELIVERED only"): the Delivered pill where V2Winners draws it, on the hero (top-right)
// and a row (its first line, before the date: `winners-delivered-row`), with both winners' drops FULFILLED on the mock.
for (const locale of LOCALES) {
  test.describe(`winners delivered in ${locale} (F50)`, () => {
    test.use(screenUse(locale));
    test(`winners-delivered-${locale}`, async ({ page }, testInfo) => {
      await presetLocale(page, locale);
      const held = await holdRequests(page, "/winners");
      await page.goto("/winners/");
      await held.held();
      await page.waitForFunction(() => window.__dropMocks?.ready === true);
      await page.evaluate((ids) => {
        const db = window.__dropMocks!.db;
        db.results[ids.lost]!.status = "FULFILLED";
        db.results[ids.won]!.status = "FULFILLED";
      }, FIXTURE_IDS);
      await held.release();
      const word = MESSAGES[locale].winners.delivered;
      await expect(page.locator("[data-hero] [data-delivered]")).toHaveText(word);
      await expect(page.locator("[data-winner-row] [data-delivered]")).toHaveText(word);
      await photosShown(page);
      await checkScreen(page, testInfo, { name: "winners-delivered", locale });
      await page.locator("[data-winner-row]").first().scrollIntoViewIfNeeded();
      await photosShown(page);
      await checkScreen(page, testInfo, { name: "winners-delivered-row", locale });
    });
  });
}
