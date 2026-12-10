import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { checkScreen } from "./check-screen";
import { codeOf } from "./codes";
import { expect, screenUse, test } from "./fixtures";
import { LOCALES, MESSAGES, presetLocale } from "./routes";
import {
  BOARD_MASK,
  WINNER_STATES,
  clippedIn,
  openWinner,
  settle,
  type WinnerState,
} from "./winner-states";

// The Winner page on the phone (F103; the owner's boards "Final · Winner detail", signed in and guest): every state in
// en and am at 360×800, each ending in checkScreen() (AC1); Show all paging newest first with the end row on top (AC3);
// the links from Winners and Home opening `/winner/?code=` (AC6; Fairness's are how-fairness.spec.ts's and
// desktop-info.spec.ts's). The desktop page is desktop-winner.spec.ts's.

for (const locale of LOCALES) {
  const copy = MESSAGES[locale];

  test.describe(`the Winner page on the phone in ${locale} (F103 AC1)`, () => {
    test.use(screenUse(locale));

    for (const state of WINNER_STATES) {
      test(`winner-${state}-${locale}`, async ({ page }, testInfo) => {
        await openWinner(page, locale, state as WinnerState);
        // The header: back to Winners and "Winner" as the h1, in every state.
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(copy.winner.title);
        const nav = page.locator("[data-shell=nav] > nav");
        await expect(nav).toBeVisible();
        await expect(nav.locator('a[aria-current="page"]')).toHaveAccessibleName(
          copy.common.navWinners,
        );
        if (state === "won" || state === "guest" || state === "delivered") {
          const card = page.locator("[data-winner-card]");
          await expect(card.getByRole("heading", { name: "Abel_77" })).toBeVisible();
          if (state === "guest") await expect(card).toContainText(copy.common.verifiedHidden);
          else await expect(card).toContainText(BOARD_MASK);
          await expect(page.locator("[data-rows] > li[data-seq]")).toHaveCount(6);
          await expect(page.locator("[data-rows] > li").first()).toHaveAttribute(
            "data-end-row",
            "",
          );
          // Each row's clock under its fee (request 029): before → after; the board's red row in `won` (seq 410, 0.8 s).
          const clocks = page.locator("[data-rows] > li[data-seq] [data-clock]");
          await expect(clocks).toHaveCount(6);
          for (const clock of await clocks.all()) {
            await expect(clock).toHaveText(/^\d+:\d\d\u00a0→\u00a0\d+:\d\d$/);
          }
          await expect(page.locator('[data-clock="red"]')).toHaveCount(state === "won" ? 1 : 0);
          if (state === "won") {
            await expect(page.locator('li[data-seq="410"] [data-clock]')).toHaveAttribute(
              "data-clock",
              "red",
            );
            await expect(page.locator('li[data-seq="410"] [data-clock]')).toHaveText(
              /^0:01\u00a0→\u00a00:\d\d$/,
            );
          }
          await expect(page.locator("[data-steps]")).not.toContainText(/We called/);
          await expect(page.locator("[data-prize] [data-delivered]")).toHaveCount(
            state === "delivered" ? 1 : 0,
          );
          await expect(page.locator("[data-more] a[data-more-winner]")).not.toHaveCount(0);
          await expect(page.locator("[data-share]")).toBeVisible();
        }
        if (state === "cancelled")
          await expect(page.getByRole("heading", { name: copy.winner.cancelled })).toBeVisible();
        if (state === "pending")
          await expect(page.getByRole("heading", { name: copy.result.pendingTitle })).toBeVisible();
        if (state === "nowinner") {
          await expect(
            page.getByRole("heading", { name: copy.resultStates.noTitle }),
          ).toBeVisible();
          await expect(page.locator("[data-winner-card], [data-log]")).toHaveCount(0);
        }
        if (state === "offline")
          await expect(page.getByRole("heading", { name: copy.states.offTitle })).toBeVisible({
            timeout: 15_000,
          });
        if (state === "error")
          await expect(page.getByRole("heading", { name: copy.common.errorTitle })).toBeVisible({
            timeout: 15_000,
          });
        if (state === "loading")
          await expect(page.locator("[data-winner-loading]")).toHaveAttribute("aria-busy", "true");
        if (state !== "loading") await settle(page);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
          360,
        );
        expect(await clippedIn(page, "main")).toEqual([]);
        await checkScreen(page, testInfo, {
          name: `winner-${state}`,
          locale,
          fullPage: state === "won" || state === "guest",
        });
        // Getting the prize in view (a full-page capture puts the fixed nav over it; design review D4).
        if (state === "won" || state === "delivered") {
          await page
            .locator("[data-steps]")
            .evaluate((steps) => steps.scrollIntoView({ block: "center" }));
          await expect(page.locator("[data-delivery]")).toContainText(
            state === "delivered" ? copy.winner.delivered : copy.winner.onItsWay,
          );
          await checkScreen(page, testInfo, { name: `winner-${state}-steps`, locale });
        }
      });
    }

    test(`winner-all-${locale}`, async ({ page }, testInfo) => {
      await openWinner(page, locale, "won");
      await page
        .getByRole("button", { name: new RegExp(copy.winner.showAll.split("{")[0]!) })
        .click();
      await expect(page.locator("[data-rows] > li[data-seq]")).toHaveCount(50);
      await page.getByRole("button", { name: copy.bidLog.more }).scrollIntoViewIfNeeded();
      await settle(page);
      await checkScreen(page, testInfo, { name: "winner-all", locale });
    });
  });
}

test.describe("the Winner page's log and links (F103)", () => {
  test.use(screenUse("en"));

  test("AC3: Show all pages the log newest first, the end row always on top", async ({ page }) => {
    await openWinner(page, "en", "won");
    const rows = page.locator("[data-rows] > li[data-seq]");
    await expect(rows).toHaveCount(6);
    await page.getByRole("button", { name: "Show all 412 bids" }).click();
    await expect(rows).toHaveCount(50);
    await page.getByRole("button", { name: MESSAGES.en.bidLog.more }).click();
    await expect(rows).toHaveCount(100);
    const seqs = (
      await rows.evaluateAll((all) => all.map((li) => li.getAttribute("data-seq")))
    ).map(Number);
    expect(seqs[0]).toBe(412);
    expect(seqs).toEqual([...seqs].sort((a, b) => b - a));
    expect(new Set(seqs).size).toBe(seqs.length);
    await expect(page.locator("[data-rows] > li").first()).toHaveAttribute("data-end-row", "");
    await expect(page.locator("[data-rows] > li").first()).toHaveText("0:00 · Abel_77 wins");
  });

  test("AC6: Winners' hero and rows open the Winner page", async ({ page }) => {
    await presetLocale(page, "en");
    await page.goto("/winners/");
    const hero = page.locator("[data-hero]");
    const see = hero.getByRole("link", { name: MESSAGES.en.winners.cta });
    await expect(see).toHaveAttribute("href", `/winner/?code=${codeOf(FIXTURE_IDS.lost)}`);
    const row = page.locator("[data-winner-row]").first();
    for (const href of await row
      .getByRole("link")
      .evaluateAll((all) => all.map((a) => a.getAttribute("href"))))
      expect(href).toMatch(/^\/winner\/\?code=DR-/);
    await see.click();
    await expect(page).toHaveURL(new RegExp(`/winner/\\?code=${codeOf(FIXTURE_IDS.lost)}$`));
    await expect(page.locator("[data-winner-card]")).toContainText("Abel_77");
  });

  test("AC6: Home's They tapped last opens the Winner page", async ({ page }) => {
    await presetLocale(page, "en");
    await page.goto("/");
    const winners = page.getByRole("region", { name: MESSAGES.en.home.winners });
    const link = winners.getByRole("listitem").first().getByRole("link").first();
    await expect(link).toHaveAttribute("href", /^\/winner\/\?code=DR-/);
    await link.click();
    await expect(page).toHaveURL(/\/winner\/\?code=DR-/);
    await expect(page.locator("[data-winner-card]")).toBeVisible();
  });
});
