import { devices, type Page } from "@playwright/test";
import type { LiveStory } from "../packages/live/src/testing/index";
import type { You } from "../packages/live/src/ws-types";
import { checkScreen } from "./check-screen";
import { codeOf } from "./codes";
import { expect, screenUse, test } from "./fixtures";
import { LOCALES, MESSAGES, type Locale } from "./routes";
import { WAIT_DROP, openWait, youBefore } from "./wait-room";
import { clippedIn, settle } from "./winner-states";

// The waiting room on desktop (F107; the owner's board "Desktop · Waiting room · 4 min to go", from 1024 px) at 1440,
// 1280 and 1024 px in en and am, each ending in checkScreen() at its width (AC1): the stage card with the big countdown,
// Before it starts, What your bids cost, How the clock works, Practice and Leave; Drops the top bar's section, no bottom
// bar, no phone body beside it. At 1440 the other states: short, none covered (the demo line), top-ups on (phase 2),
// days to go, moved, offline and loading.

type Screen = { width: number; height: number };
const WIDE: Screen = { width: 1440, height: 900 };
const WIDTHS: Screen[] = [WIDE, { width: 1280, height: 900 }, { width: 1024, height: 800 }];
const HOUR = 3_600_000;
/** The fixtures' start: 5:14:30 from now (e2e/wait-room.ts's). */
const TO_START_MS = (5 * 3600 + 14 * 60 + 30) * 1000;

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

/** The scheduled room: the snapshot and the user's `you` (entry paid, no bids) with `you`'s numbers. */
const room =
  (startInMs: number, you: Partial<You> = {}) =>
  (story: LiveStory) => {
    const atS = -Math.round(startInMs / 1000);
    return [story.scheduled(atS), youBefore(story, atS, you)];
  };

const board = (page: Page) => page.locator("[data-desktop-wait]");

/** The desktop page has landed whole: the countdown on the server's clock, the entry and the cover line. */
async function landed(page: Page, locale: Locale) {
  const copy = MESSAGES[locale];
  await expect(board(page)).toBeVisible();
  const bar = page.locator("header[data-desktop-bar]");
  // Drops is the waiting room's section (plan D14).
  await expect(bar.getByRole("link", { name: copy.common.navDrops, exact: true })).toHaveAttribute(
    "aria-current",
    "true",
  );
  // One Main landmark: the top bar's (the BottomNav shares its name, and is gone from 1024 px).
  await expect(page.getByRole("navigation", { name: copy.common.navLabel })).toHaveCount(1);
  await expect(page.locator("[data-shell=nav]")).toBeHidden();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(copy.waitingRoom.title);
  await expect(board(page).locator('[data-clock]:not([data-clock="placeholder"])')).toBeVisible();
  await expect(board(page).locator('[data-row="entry"]')).toBeVisible();
  await expect(board(page).locator('[data-row="cover"]')).toBeVisible();
  // The phone body isn't drawn beside it.
  await expect(page.locator("[data-waiting]")).toHaveCount(0);
}

/** Nothing overflows the window or its box (long Amharic included). */
async function fits(page: Page, screen: Screen) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    screen.width,
  );
  expect(await clippedIn(page, "[data-desktop-wait]")).toEqual([]);
}

for (const locale of LOCALES) {
  const copy = MESSAGES[locale];

  for (const screen of WIDTHS) {
    test.describe(`the waiting room on desktop at ${screen.width} in ${locale} (F107 AC1)`, () => {
      test.use({ ...desktopAt(screen), ...screenUse(locale) });

      test(`desk-wait-ready-${screen.width}-${locale}`, async ({ page, request }, testInfo) => {
        // Every bid covered (ETB 200), the SMS reminder on: the board has no reminder line (the spec).
        await openWait(page, request, testInfo, locale, {
          smsOn: true,
          messages: room(TO_START_MS, { balanceSantim: 20000 }),
        });
        await landed(page, locale);
        const b = board(page);
        await expect(b.locator('[data-row="cover"]')).toHaveAttribute("data-tone", "ok");
        await expect(b.locator('[data-row="sms"]')).toHaveCount(0);
        await expect(b.getByRole("button", { name: copy.waitingRoom.topup })).toHaveCount(0);
        // Rule 7 before the first bid: the server's worst case (ETB 10 + 158) and the ladder's 10 fees.
        await expect(b.locator("[data-max-spend]")).toContainText("168");
        await expect(b.locator("[data-ladder] li")).toHaveCount(10);
        await expect(b.locator("[data-clock-steps] li")).not.toHaveCount(0);
        await expect(b.getByRole("switch")).toBeVisible();
        await expect(b.getByRole("link", { name: copy.wait.desk.practice })).toHaveAttribute(
          "href",
          "/practice/",
        );
        await expect(b.locator("[data-leave]")).toHaveAttribute("href", "/drops/");
        // The stage and the aside side by side, 32 px apart; the content box 1,200 px from 1280, 48 px each side below.
        const stage = (await b.locator("section[aria-labelledby=starts-in]").boundingBox())!;
        const before = (await b.locator("[data-before]").boundingBox())!;
        expect(Math.round(before.y)).toBe(Math.round(stage.y));
        expect(Math.round(before.x - (stage.x + stage.width))).toBe(32);
        const wrap = (await page.locator("[data-desktop-wait] > div").boundingBox())!;
        expect(Math.round(wrap.width)).toBe(screen.width >= 1280 ? 1200 : screen.width - 96);
        // Touch targets: the sound toggle, Practice and Leave are 48 px or more (rule 10).
        for (const target of [
          b.getByRole("switch"),
          b.getByRole("link", { name: copy.wait.desk.practice }),
          b.locator("[data-leave]"),
        ]) {
          expect((await target.boundingBox())!.height).toBeGreaterThanOrEqual(48);
        }
        await fits(page, screen);
        await settle(page);
        await checkScreen(page, testInfo, {
          name: `desk-wait-ready-${screen.width}`,
          locale,
          screen,
          fullPage: true,
        });
      });
    });
  }

  test.describe(`the waiting room on desktop, states at 1440 in ${locale} (F107)`, () => {
    test.use({ ...desktopAt(WIDE), ...screenUse(locale) });

    test(`desk-wait-short-1440-${locale}`, async ({ page, request }, testInfo) => {
      // ETB 75 covers 7 of 10: the amber line alone; phase 1: no Top up, no demo line.
      await openWait(page, request, testInfo, locale, { smsOn: true });
      await landed(page, locale);
      await expect(board(page).locator('[data-row="cover"]')).toHaveAttribute("data-tone", "warn");
      await expect(board(page).locator("[data-demo-low]")).toHaveCount(0);
      await expect(page.getByRole("button", { name: copy.waitingRoom.topup })).toHaveCount(0);
      await fits(page, WIDE);
      await settle(page);
      await checkScreen(page, testInfo, { name: "desk-wait-short-1440", locale, screen: WIDE });
    });

    test(`desk-wait-none-1440-${locale}`, async ({ page, request }, testInfo) => {
      // ETB 1 covers no bid: the demo line (phase 1's way to more money).
      await openWait(page, request, testInfo, locale, {
        messages: room(TO_START_MS, { balanceSantim: 100 }),
      });
      await landed(page, locale);
      await expect(board(page).locator("[data-demo-low]")).toHaveText(copy.waitingRoom.demoLow);
      await settle(page);
      await checkScreen(page, testInfo, { name: "desk-wait-none-1440", locale, screen: WIDE });
    });

    test(`desk-wait-topup-1440-${locale}`, async ({ page, request }, testInfo) => {
      // Phase 2 (top-ups on): Top up › under the short line opens today's top-up sheet.
      await openWait(page, request, testInfo, locale, { topups: true });
      await landed(page, locale);
      const topUp = board(page)
        .locator("[data-before]")
        .getByRole("button", { name: copy.waitingRoom.topup });
      await expect(topUp).toBeVisible();
      await settle(page);
      await checkScreen(page, testInfo, { name: "desk-wait-topup-1440", locale, screen: WIDE });
      await topUp.click();
      await expect(page.getByRole("dialog")).toBeVisible();
    });

    test(`desk-wait-days-1440-${locale}`, async ({ page, request }, testInfo) => {
      await openWait(page, request, testInfo, locale, { startInMs: 2 * 24 * HOUR + 5 * HOUR });
      await landed(page, locale);
      // Two days and five hours: the days above the clock, the clock as h:mm:ss.
      await expect(board(page).locator("[data-clock]")).toHaveAttribute(
        "data-clock",
        /^\d{1,2}:\d\d:\d\d$/,
      );
      // The days line itself (wait.days for 2, "# days"), and the timer's name starts with it.
      const days = copy.wait.days.replace(/^.*other \{(.*)\}\}$/, "$1").replace("#", "2");
      await expect(board(page).locator("[data-days]")).toHaveText(days);
      await expect(board(page).getByRole("timer")).toHaveAccessibleName(new RegExp(`^${days} `));
      await fits(page, WIDE);
      await settle(page);
      await checkScreen(page, testInfo, { name: "desk-wait-days-1440", locale, screen: WIDE });
    });

    test(`desk-wait-moved-1440-${locale}`, async ({ page, request }, testInfo) => {
      // B25's postpone: two hours later; the moved line above the stage, the countdown to the new start.
      const opened = await openWait(page, request, testInfo, locale, { smsOn: true });
      await landed(page, locale);
      await opened.live.push(opened.story.postponed(0, -Math.round(TO_START_MS / 1000), 2 * 3600));
      await expect(board(page).locator("[data-moved]")).toBeVisible();
      await expect(board(page).locator("[data-clock]")).toHaveAttribute("data-clock", /^7:1[34]:/);
      await settle(page);
      await checkScreen(page, testInfo, { name: "desk-wait-moved-1440", locale, screen: WIDE });
    });

    test(`desk-wait-offline-1440-${locale}`, async ({ page, request }, testInfo) => {
      const opened = await openWait(page, request, testInfo, locale, {
        messages: room(TO_START_MS, { balanceSantim: 20000 }),
      });
      await landed(page, locale);
      // As the network would: no new socket, and the open one closed.
      await opened.live.refuse(60_000);
      await page.context().setOffline(true);
      await opened.live.drop();
      await expect(board(page).getByText(copy.states.offTitle)).toBeVisible();
      await expect(board(page).locator("[data-clock]")).toHaveAttribute("data-stale", "");
      await page.mouse.move(2, 2);
      await checkScreen(page, testInfo, { name: "desk-wait-offline-1440", locale, screen: WIDE });
    });

    test(`desk-wait-connecting-1440-${locale}`, async ({ page, request }, testInfo) => {
      // No socket yet (its ticket never answers), so no pong: a quiet Connecting… in the clock's line, never the
      // computer's own time and never a giant "–:––" (F107b, Answered 5).
      await openWait(page, request, testInfo, locale, { stall: "/live/ticket" });
      await expect(board(page)).toBeVisible();
      const clock = board(page).locator("[data-clock]");
      await expect(clock).toHaveAttribute("data-clock", "placeholder");
      await expect(clock).toHaveText(copy.wait.connecting);
      await expect(clock).toHaveAttribute("role", "status");
      await page.mouse.move(2, 2);
      await checkScreen(page, testInfo, {
        name: "desk-wait-connecting-1440",
        locale,
        screen: WIDE,
      });
    });

    test(`desk-wait-loading-1440-${locale}`, async ({ page, request }, testInfo) => {
      // The drop's own read never answers: the desktop skeleton, never the phone's.
      await openWait(page, request, testInfo, locale, {
        stall: `/drops/by-code/${codeOf(WAIT_DROP)}`,
      });
      await expect(page.locator('[data-desktop-skeleton="wait"]')).toBeVisible();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(copy.waitingRoom.title);
      await expect(page.locator("[data-shell=nav]")).toBeHidden();
      await page.mouse.move(2, 2);
      await checkScreen(page, testInfo, { name: "desk-wait-loading-1440", locale, screen: WIDE });
    });
  });
}
