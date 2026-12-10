import { devices, type Page } from "@playwright/test";
import { checkScreen } from "./check-screen";
import { expect, screenUse, test } from "./fixtures";
import { expectMyDropsLinks, reachMyDropsState, type MyDropsState } from "./my-drops";
import { LOCALES, MESSAGES, type Locale } from "./routes";
import { clippedIn, settle } from "./winner-states";

// My drops on desktop (F104; the owner's board "Desktop · My drops", from 1024 px) at 1440, 1280 and 1024 px in en and
// am, each ending in checkScreen() at its width: the h1 and line, Live now / Upcoming · entry paid / Finished as wide
// rows with their actions on the right, the side column (the Telegram card; the Daily limit only with safer play), My
// drops current in the top bar, no bottom bar. At 1440 the other states: finished (from `?tab=finished`), the safer-play
// Daily limit, empty with the live join, loading and error.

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

/** The desktop page has landed: its mark, the top bar with My drops current, no bottom bar. */
async function landed(page: Page, locale: Locale) {
  const copy = MESSAGES[locale];
  await expect(page.locator("[data-desktop-my-drops]")).toBeVisible();
  const bar = page.locator("header[data-desktop-bar]");
  await expect(bar.getByRole("link", { name: copy.common.navMyDrops })).toHaveAttribute(
    "aria-current",
    "page",
  );
  // One Main landmark: the top bar's (the BottomNav shares its name, and is gone from 1024 px).
  await expect(page.getByRole("navigation", { name: copy.common.navLabel })).toHaveCount(1);
  await expect(page.locator("[data-shell=nav]")).toBeHidden();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(copy.myDrops.title);
}

/** Nothing overflows the window or its box (long Amharic included). */
async function fits(page: Page, screen: Screen) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    screen.width,
  );
  expect(await clippedIn(page, "[data-desktop-my-drops]")).toEqual([]);
}

for (const locale of LOCALES) {
  const copy = MESSAGES[locale];

  for (const screen of WIDTHS) {
    test.describe(`My drops on desktop at ${screen.width} in ${locale} (F104)`, () => {
      test.use({ ...desktopAt(screen), ...screenUse(locale) });

      test(`desk-my-drops-active-${screen.width}-${locale}`, async ({
        page,
        request,
      }, testInfo) => {
        await reachMyDropsState(page, locale, "active", { request, testInfo });
        await landed(page, locale);
        const desk = page.locator("[data-desktop-my-drops]");
        await expectMyDropsLinks(page, locale, "active", desk);
        await expect(desk.getByRole("heading", { level: 2 })).toHaveText([
          copy.myDrops.liveH,
          copy.myDrops.soonH,
          copy.myDrops.doneH,
        ]);
        // The live row: its Bid back on the right of its text from 1280 (the board), under it at 1024 if it must.
        const live = desk.locator("[data-live-card]");
        const bid = live.getByRole("link", { name: /ETB/ });
        await expect(bid).toBeVisible();
        const [liveBox, bidBox] = [(await live.boundingBox())!, (await bid.boundingBox())!];
        if (screen.width >= 1280) {
          expect(bidBox.x).toBeGreaterThan(liveBox.x + liveBox.width / 2);
          expect(Math.round(bidBox.width)).toBe(230);
        }
        expect(bidBox.height).toBeGreaterThanOrEqual(48);
        // The side column beside the list: 340 px from 1280, 300 px at 1024; the Telegram card in it.
        const help = page.locator("[data-telegram]");
        await expect(help).toBeVisible();
        const helpBox = (await help.boundingBox())!;
        expect(Math.round(helpBox.width)).toBe(screen.width >= 1280 ? 340 : 300);
        expect(helpBox.x).toBeGreaterThan(liveBox.x + liveBox.width);
        await expect(page.locator("[data-daily-limit]")).toHaveCount(0); // phase 1: safer play off
        await fits(page, screen);
        await settle(page);
        await checkScreen(page, testInfo, {
          name: `desk-my-drops-active-${screen.width}`,
          locale,
          screen,
          fullPage: true,
        });
      });
    });
  }

  test.describe(`My drops on desktop, states at 1440 in ${locale} (F104)`, () => {
    test.use({ ...desktopAt(WIDE), ...screenUse(locale) });

    const STATES: { name: string; state: MyDropsState; saferPlay?: boolean }[] = [
      { name: "finished", state: "finished" },
      { name: "limit", state: "active", saferPlay: true },
      { name: "empty-live", state: "empty-live" },
      { name: "loading", state: "loading" },
      { name: "error", state: "error" },
    ];
    for (const { name, state, saferPlay } of STATES) {
      test(`desk-my-drops-${name}-1440-${locale}`, async ({ page, request }, testInfo) => {
        await reachMyDropsState(page, locale, state, { request, testInfo }, { saferPlay });
        if (state === "loading") {
          // The page's own loading under its real title (the first-load skeleton gave way to the chunk).
          await expect(
            page.locator("[data-desktop-my-drops] [data-my-drops-loading]"),
          ).toBeVisible();
          await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
          await page.mouse.move(2, 2);
        } else {
          await landed(page, locale);
          if (name === "finished") {
            await expect(
              page.getByRole("heading", { level: 2, name: copy.myDrops.doneH }),
            ).toBeInViewport();
            await expect(page.locator("[data-claim]")).toBeVisible();
            await expectMyDropsLinks(
              page,
              locale,
              "finished",
              page.locator("[data-desktop-my-drops]"),
            );
            // The full-page shot from the top: scrolled to Finished, the sticky bar would sit over the title.
            await page.evaluate(() => window.scrollTo(0, 0));
          }
          if (name === "limit") {
            const limit = page.locator("[data-daily-limit]");
            await expect(limit).toContainText(copy.myDrops.limitT);
            await expect(limit.getByRole("link", { name: copy.myDrops.myLimits })).toHaveAttribute(
              "href",
              "/me/limits/",
            );
          }
          if (name === "empty-live") {
            await expect(
              page.getByRole("heading", { name: copy.myDrops.emptyTitle }),
            ).toBeVisible();
            await expect(page.getByText(copy.myDrops.liveNowJoin)).toBeVisible();
          }
          await fits(page, WIDE);
          await settle(page);
        }
        await checkScreen(page, testInfo, {
          name: `desk-my-drops-${name}-1440`,
          locale,
          screen: WIDE,
          fullPage: state !== "loading",
        });
      });
    }
  });
}
