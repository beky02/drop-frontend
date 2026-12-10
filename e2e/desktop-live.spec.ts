import { devices, type APIRequestContext, type Page, type TestInfo } from "@playwright/test";
import { checkScreen } from "./check-screen";
import { expect, screenUse, test } from "./fixtures";
import {
  FINAL_AT,
  LEADING_YOU,
  openRoom,
  reachLiveState,
  type LiveRoom,
  type LiveState,
} from "./live-room";
import { LOCALES, MESSAGES, type Locale } from "./routes";
import { clippedIn, settle } from "./winner-states";

// The live room on desktop (F106; the owner's boards "Desktop · Live room": outbid, leading, final phase; from 1024 px)
// at 1440, 1280 and 1024 px in en and am, each ending in checkScreen() at its width: the room's notices, the stage card
// (LIVE, the big clock, the phase, who leads, the product line) and the bid log on the left, the action column on the
// right (the banner, the bid button with its price, Spent and Bids left, the ladder, Leave), Drops current in the top
// bar, no bottom bar. At 1440 the phone room's other states in this layout, the lock while a bid is placed (rule 2)
// among them, and the loading, offline and error screens.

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

/** The board's final phase: the user leading in "Final", 20 s on the red clock (plan D8's banner counts them). */
async function finalLeading(
  page: Page,
  request: APIRequestContext,
  testInfo: TestInfo,
  locale: Locale,
): Promise<LiveRoom> {
  const opened = await openRoom(page, request, testInfo, locale, {
    at: FINAL_AT,
    messages: (s) => [
      s.snapshot(3412, FINAL_AT, { deadlineAt: s.at(FINAL_AT + 20) }),
      s.you(3412, FINAL_AT, LEADING_YOU),
    ],
  });
  await expect(page.locator('[data-phase="FINAL"]')).toBeVisible();
  await expect(page.locator('button[data-state="leading"]')).toBeVisible();
  return opened;
}

type Board = "outbid" | "leading" | "final";
const BOARDS: Board[] = ["outbid", "leading", "final"];

async function reachBoard(
  page: Page,
  request: APIRequestContext,
  testInfo: TestInfo,
  locale: Locale,
  board: Board,
) {
  if (board === "final") return finalLeading(page, request, testInfo, locale);
  return reachLiveState(page, request, testInfo, locale, board);
}

/** The desktop room has landed: its mark, Drops current in the top bar, one Main landmark, no bottom bar. */
async function landed(page: Page, locale: Locale) {
  const copy = MESSAGES[locale];
  await expect(page.locator("[data-desktop-room]")).toBeVisible();
  await expect(page.locator('header[data-desktop-bar] a[href="/drops/"]')).toHaveAttribute(
    "aria-current",
    "true",
  );
  await expect(page.getByRole("navigation", { name: copy.common.navLabel })).toHaveCount(1);
  await expect(page.locator("[data-shell=nav]")).toBeHidden();
}

/** Nothing overflows the window or its box (long Amharic included). */
async function fits(page: Page, screen: Screen) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    screen.width,
  );
  expect(await clippedIn(page, "[data-desktop-room]")).toEqual([]);
}

for (const locale of LOCALES) {
  const copy = MESSAGES[locale];

  for (const screen of WIDTHS) {
    test.describe(`The live room on desktop at ${screen.width} in ${locale} (F106)`, () => {
      test.use({ ...desktopAt(screen), ...screenUse(locale) });

      for (const board of BOARDS) {
        test(`desk-live-${board}-${screen.width}-${locale}`, async ({
          page,
          request,
        }, testInfo) => {
          await reachBoard(page, request, testInfo, locale, board);
          await landed(page, locale);
          // Two columns: the stage and the log on the left, the action column on the right (468 px from 1280, 380 below).
          const stage = (await page.getByRole("timer").boundingBox())!;
          const aside = (await page.locator("[data-room-actions]").boundingBox())!;
          expect(aside.x).toBeGreaterThan(stage.x + stage.width);
          expect(Math.round(aside.width)).toBe(screen.width >= 1280 ? 468 : 380);
          const log = page.getByRole("region", { name: copy.liveRoomEdgeCases.logT });
          await expect(log.getByRole("listitem").first()).toBeVisible();
          // The banner and the button of each board; the price on the button (rule 7).
          const button = page.locator("[data-room-actions] button[data-state]");
          if (board === "outbid") {
            await expect(page.locator('[data-room-actions] [data-tone="outbid"]')).toBeVisible();
            await expect(button).toHaveAttribute("data-state", "back");
            await expect(button).toContainText("ETB 10");
            await expect(page.getByRole("timer")).not.toHaveAttribute("data-final");
          } else {
            await expect(page.locator('[data-room-actions] [data-tone="leading"]')).toBeVisible();
            await expect(button).toHaveAttribute("data-state", "leading");
            await expect(button).toContainText("ETB 15");
            await expect(page.locator('[data-leader="you"]')).toBeVisible();
          }
          if (board === "final") {
            await expect(page.getByRole("timer")).toHaveAttribute("data-final", "true");
            await expect(page.locator('[data-room-actions] [data-tone="leading"]')).toContainText(
              copy.liveRoomEdgeCases.finT,
            );
          }
          await expect(page.locator("[data-room-actions] [data-cell]")).toHaveCount(10);
          await fits(page, screen);
          await settle(page);
          await checkScreen(page, testInfo, {
            name: `desk-live-${board}-${screen.width}`,
            locale,
            screen,
            fullPage: true,
          });
        });
      }
    });
  }

  test.describe(`The live room on desktop, states at 1440 in ${locale} (F106)`, () => {
    test.use({ ...desktopAt(WIDE), ...screenUse(locale) });

    const STATES: LiveState[] = [
      "final",
      "joined",
      "placing",
      "demo-low",
      "all-used",
      "reconnecting",
      "paused",
      "ended",
    ];
    for (const state of STATES) {
      const name = state === "final" ? "final-outbid" : state;
      test(`desk-live-${name}-1440-${locale}`, async ({ page, request }, testInfo) => {
        await reachLiveState(page, request, testInfo, locale, state);
        await landed(page, locale);
        const button = page.locator("[data-room-actions] button[data-state]");
        if (state === "placing") {
          // Locked until the server answers (rule 2): the spinner, busy and not tappable, nobody leading yet.
          await expect(button).toHaveAttribute("aria-busy", "true");
          await expect(button).toHaveAttribute("aria-disabled", "true");
          await expect(page.locator('[data-leader="you"]')).toHaveCount(0);
          await expect(page.locator("[data-desktop-room]")).not.toContainText(copy.live.leading);
        }
        if (state === "reconnecting" || state === "paused" || state === "ended") {
          // A leading user whose room isn't live: the pill names them, never "You're leading" (review L1, F06f L1).
          await expect(page.locator("[data-leader]")).toHaveAttribute("data-leader", "me");
          await expect(page.locator("[data-leader]")).not.toContainText(copy.live.leading);
        }
        if (state === "demo-low" && locale === "en") {
          // Phase 1 (rule 12): the demo line, nothing to top up, no telebirr.
          await expect(page.locator("[data-desktop-room]")).not.toContainText(/top.?up|telebirr/i);
        }
        await fits(page, WIDE);
        await settle(page);
        await checkScreen(page, testInfo, {
          name: `desk-live-${name}-1440`,
          locale,
          screen: WIDE,
          fullPage: true,
        });
      });
    }

    for (const state of ["loading", "offline", "stuck"] as const) {
      test(`desk-live-${state}-1440-${locale}`, async ({ page, request }, testInfo) => {
        await reachLiveState(page, request, testInfo, locale, state);
        if (state === "loading") {
          await expect(page.locator('[data-desktop-skeleton="live"]')).toBeVisible();
        }
        await expect(page.locator("header[data-desktop-bar]")).toBeVisible();
        await expect(page.locator("[data-shell=nav]")).toBeHidden();
        await page.mouse.move(2, 2);
        await checkScreen(page, testInfo, {
          name: `desk-live-${state}-1440`,
          locale,
          screen: WIDE,
          fullPage: state !== "loading",
        });
      });
    }
  });
}
