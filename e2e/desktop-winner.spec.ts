import { devices, type Page } from "@playwright/test";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { checkScreen } from "./check-screen";
import { codeOf } from "./codes";
import { expect, screenUse, test } from "./fixtures";
import { LOCALES, MESSAGES, type Locale } from "./routes";
import { BOARD_MASK, clippedIn, openWinner, settle, type WinnerState } from "./winner-states";

// The Winner page on desktop (F103; the owner's boards "Desktop · Winner detail (result + bid log)" and "· guest") at
// 1440, 1280 and 1024 px in en and am, signed in and guest, each ending in checkScreen() at its width (AC1): the
// breadcrumb, the prize and winner panels, the table with its Clock column (F100b), the fairness card, More winners. At
// 1440 the cancelled, pending and loading states, and Download CSV (the public log.csv saved as a file).

type Screen = { width: number; height: number };
const WIDE: Screen = { width: 1440, height: 900 };
const WIDTHS: Screen[] = [WIDE, { width: 1280, height: 900 }, { width: 1024, height: 800 }];

/** A laptop's browser: no touch, a mouse, the window at `screen` (Desktop Chrome's agent; the project's browser). */
const desktopAt = (screen: Screen) =>
  ({
    userAgent: devices["Desktop Chrome"].userAgent,
    viewport: screen,
    screen,
    deviceScaleFactor: 1,
    isMobile: false,
    hasTouch: false,
  }) as const;

/** The desktop page has landed with the right top bar (Sign in only for a guest). */
async function landed(page: Page, locale: Locale, guest: boolean) {
  await expect(page.locator("[data-desktop-winner]")).toBeVisible();
  const bar = page.locator("header[data-desktop-bar]");
  await expect(bar).toBeVisible();
  await expect(bar.getByText(MESSAGES[locale].home.signIn, { exact: true })).toHaveCount(
    guest ? 1 : 0,
  );
}

for (const locale of LOCALES) {
  const copy = MESSAGES[locale];

  for (const screen of WIDTHS) {
    test.describe(`the Winner page on desktop at ${screen.width} in ${locale} (F103 AC1)`, () => {
      test.use({ ...desktopAt(screen), ...screenUse(locale) });

      for (const state of ["won", "guest"] as const) {
        test(`desk-winner-${state}-${screen.width}-${locale}`, async ({ page }, testInfo) => {
          const guest = state === "guest";
          await openWinner(page, locale, state);
          await landed(page, locale, guest);
          // One h1 ("Winner", for screen readers) and the breadcrumb back to Winners.
          await expect(page.getByRole("heading", { level: 1 })).toHaveText(copy.winner.title);
          await expect(
            page
              .locator("[data-desktop-winner]")
              .getByRole("link", { name: copy.common.navWinners, exact: true }),
          ).toHaveAttribute("href", "/winners/");
          // Winners is the top bar's section (aria-current true, F95's way for a drop's page).
          await expect(
            page
              .locator("header[data-desktop-bar]")
              .getByRole("link", { name: copy.common.navWinners }),
          ).toHaveAttribute("aria-current", "true");
          const card = page.locator("[data-winner-card]");
          await expect(card.getByRole("heading", { name: "Abel_77" })).toBeVisible();
          if (guest) await expect(card).toContainText(copy.common.verifiedHidden);
          else await expect(card).toContainText(BOARD_MASK);
          // The table: 5 columns, Clock last (request 029), the wide end row first, 6 rows, each with its clock; the
          // board's red row in `won` (seq 410, 0.8 s).
          const table = page.getByRole("table");
          await expect(table.getByRole("columnheader")).toHaveCount(5);
          await expect(table.getByRole("columnheader").last()).toHaveText(copy.winner.colClock);
          await expect(table.locator("tr[data-seq]")).toHaveCount(6);
          await expect(table.locator("tr[data-seq] [data-clock]")).toHaveCount(6);
          await expect(table.locator('[data-clock="red"]')).toHaveCount(state === "won" ? 1 : 0);
          // Each bidder's nickname on one line at every width (the Clock column once broke them at 1024; review D1).
          expect(
            await table.locator("tr[data-seq] td:nth-child(3) b").evaluateAll((nodes) =>
              // A flex item (the name beside its mask): its lines are its height over its line height.
              nodes.map((node) =>
                Math.round(
                  node.getBoundingClientRect().height /
                    Number.parseFloat(getComputedStyle(node).lineHeight),
                ),
              ),
            ),
          ).toEqual([1, 1, 1, 1, 1, 1]);
          if (state === "won") {
            await expect(table.locator('tr[data-seq="410"] [data-clock]')).toHaveText(
              /^0:01\u00a0→\u00a00:\d\d$/,
            );
          }
          await expect(table.locator("tbody tr").first()).toHaveAttribute("data-end-row", "");
          await expect(page.getByRole("button", { name: copy.winner.csv })).toBeVisible();
          await expect(page.locator("[data-checks] li")).toHaveCount(2);
          await expect(page.locator("[data-more] a[data-more-winner]")).not.toHaveCount(0);
          // The panels side by side; the content box 1,200 px from 1280, 48 px each side below.
          const prize = (await page.locator("[data-prize]").boundingBox())!;
          const winner = (await card.boundingBox())!;
          expect(Math.round(prize.y)).toBe(Math.round(winner.y));
          expect(Math.round(winner.x - (prize.x + prize.width))).toBe(32);
          const wrap = (await page.locator("[data-desktop-winner] > div").boundingBox())!;
          expect(Math.round(wrap.width)).toBe(screen.width >= 1280 ? 1200 : screen.width - 96);
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth),
          ).toBeLessThanOrEqual(screen.width);
          expect(await clippedIn(page, "[data-desktop-winner]")).toEqual([]);
          await settle(page);
          await checkScreen(page, testInfo, {
            name: `desk-winner-${state}-${screen.width}`,
            locale,
            screen,
            fullPage: true,
          });
        });
      }
    });
  }

  test.describe(`the Winner page on desktop, states at 1440 in ${locale} (F103)`, () => {
    test.use({ ...desktopAt(WIDE), ...screenUse(locale) });

    for (const state of ["cancelled", "pending", "loading", "delivered"] as const) {
      test(`desk-winner-${state}-1440-${locale}`, async ({ page }, testInfo) => {
        await openWinner(page, locale, state as WinnerState);
        await expect(page.locator("[data-desktop-winner]")).toBeVisible();
        if (state === "cancelled") {
          await expect(page.getByRole("heading", { name: copy.winner.cancelled })).toBeVisible();
          await expect(page.getByRole("table").locator("tr[data-seq]")).toHaveCount(6);
          await expect(page.locator("[data-end-row]")).toHaveCount(0);
        }
        if (state === "pending")
          await expect(page.getByRole("heading", { name: copy.result.pendingTitle })).toBeVisible();
        if (state === "loading")
          await expect(page.locator("[data-desktop-winner] [data-winner-loading]")).toBeVisible();
        if (state === "delivered") {
          await expect(page.locator("[data-prize] [data-delivered]")).toHaveText(
            copy.winner.delivered,
          );
          await expect(page.locator('[data-delivery="delivered"]')).toBeVisible();
        }
        if (state !== "loading") await settle(page);
        else await page.mouse.move(2, 2);
        await checkScreen(page, testInfo, {
          name: `desk-winner-${state}-1440`,
          locale,
          screen: WIDE,
          fullPage: state !== "loading",
        });
      });
    }
  });
}

test.describe("the Winner page on desktop: Download CSV (F103 plan D7)", () => {
  test.use({ ...desktopAt(WIDE), ...screenUse("en") });

  test("saves the public log.csv as <code>-bid-log.csv, the header first", async ({ page }) => {
    await openWinner(page, "en", "won");
    await expect(page.locator("[data-desktop-winner]")).toBeVisible();
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: MESSAGES.en.winner.csv }).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe(`${codeOf(FIXTURE_IDS.lost)}-bid-log.csv`);
    const body = await (await file.createReadStream()).toArray();
    expect(Buffer.concat(body).toString("utf8").split("\r\n")[0]).toBe(
      "seq,handle,bid_number,accepted_at,prev_hash,hash",
    );
  });
});
