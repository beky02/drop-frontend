import { devices, type Page } from "@playwright/test";
import type {} from "../packages/api/src/mocks/browser";
import { checkScreen } from "./check-screen";
import { expect, screenUse, test } from "./fixtures";
import { LOCALES, MESSAGES, presetLocale, type Locale } from "./routes";
import { clippedIn, settle } from "./winner-states";

// F110: the practice pages on desktop (the owner's boards "Desktop · Practice ×4", 1440 px) at 1440, 1280 and 1024 px
// in en and am, each ending in checkScreen() at its width: step 1 (the step row, the title column with the clock note,
// the round and its outcomes), step 2 with the right pick (the three people side by side), the free round outbid by a
// bot, signed in (the stage card beside the bid card and Last bids, the user's own row with their own mask: rule 9),
// and Done after a won round, drawn in place (its chips and buttons beside "In a real drop"; no starter card). Nothing overflows the
// window and no text is cut off at any width. The phone pages at 360: e2e/practice.spec.ts.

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

const STATES = ["watch", "quiz-right", "live-outbid", "done-won"] as const;
type State = (typeof STATES)[number];

type Seeded = Window & { realRandom?: () => number };

/**
 * Starts the round on `seed`: Math.random() returns it until Start has been tapped (the desktop page draws other
 * random numbers meanwhile, so a one-shot override, as e2e/practice.spec.ts's, can go to them), then the real one.
 */
async function startOn(page: Page, locale: Locale, seed: number) {
  await page.evaluate(
    (value) => {
      const seeded = window as Seeded;
      seeded.realRandom = Math.random;
      Math.random = () => value;
    },
    seed / 2 ** 31,
  );
  await page.getByRole("button", { name: MESSAGES[locale].practice.introGo }).click();
  await page.evaluate(() => {
    const seeded = window as Seeded;
    if (seeded.realRandom) Math.random = seeded.realRandom;
  });
  await page.clock.runFor(1000);
}

async function reach(page: Page, locale: Locale, state: State) {
  const copy = MESSAGES[locale];
  const p = copy.practice;
  const desk = page.locator("[data-desktop-practice]");
  if (state === "live-outbid") {
    await presetLocale(page, locale); // signed in through the mock telebirr bridge
    await page.clock.install();
    await page.goto("/practice/live/");
    await expect(page.getByRole("dialog", { name: p.introTitle })).toBeVisible();
    await expect(desk).toBeVisible();
    await startOn(page, locale, 3);
    await page.getByRole("button", { name: p.bid }).click();
    await page.clock.runFor(6000);
    await expect(desk.locator("[data-leader=bot]")).toBeVisible();
    // The user's own row: their handle, "(you)" and their own mask (rule 9: never a full number).
    const own = desk.locator("li[data-you]");
    await expect(own).toContainText(copy.live.you);
    await expect(own).toContainText(/\+251 9•• ••• \d{3}/);
    return;
  }
  await presetLocale(page, locale, { signedOut: true });
  if (state === "watch") {
    await page.goto("/practice/");
    await expect(desk.getByRole("heading", { level: 1, name: p.wTitle })).toBeVisible();
    await expect(desk.getByText(/3:00/)).toBeVisible(); // the clock note from `/config`'s phases
  } else if (state === "quiz-right") {
    await page.goto("/practice/quiz/");
    await expect(desk.getByRole("heading", { level: 1, name: p.qTitle })).toBeVisible();
    await desk.getByRole("button", { name: "Meron" }).click();
    await expect(desk.getByRole("status").filter({ hasText: p.qRight })).toBeVisible();
  } else {
    // A won round (seed 2: nobody answers your bid), Done drawn in place at its end.
    await page.clock.install();
    await page.goto("/practice/live/");
    await expect(page.getByRole("dialog", { name: p.introTitle })).toBeVisible();
    await startOn(page, locale, 2);
    await page.getByRole("button", { name: p.bid }).click();
    await page.clock.runFor(31_000);
    await expect(desk.getByRole("heading", { level: 1, name: p.dTitle })).toBeVisible();
    await expect(page).toHaveURL(/\/practice\/live\/$/);
    await expect(desk.getByText("ETB 0", { exact: true })).toBeVisible();
    await expect(desk.getByRole("heading", { name: p.dReal })).toBeVisible();
    await expect(desk.getByText(/5:00/)).toBeVisible(); // "In a real drop"'s clock fact from `/config`
  }
}

/** Nothing overflows the window or its box (long Amharic included). */
async function fits(page: Page, screen: Screen) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    screen.width,
  );
  expect(await clippedIn(page, "[data-desktop-practice]")).toEqual([]);
}

for (const locale of LOCALES) {
  for (const screen of WIDTHS) {
    test.describe(`the practice pages on desktop at ${screen.width} in ${locale} (F110)`, () => {
      test.use({ ...desktopAt(screen), ...screenUse(locale) });
      for (const state of STATES) {
        test(`desk-practice-${state}-${screen.width}-${locale}`, async ({ page }, testInfo) => {
          await reach(page, locale, state);
          await fits(page, screen);
          // No phone page beside it, no skeleton left behind.
          await expect(page.getByRole("main")).toHaveCount(1);
          await expect(page.locator("[data-desktop-skeleton]")).toHaveCount(0);
          await settle(page);
          await checkScreen(page, testInfo, {
            name: `desk-practice-${state}-${screen.width}`,
            locale,
            screen,
            fullPage: true,
          });
        });
      }
    });
  }
}

test.describe("the practice lesson's columns at 1440 (F110)", () => {
  test.use({ ...desktopAt(WIDE), ...screenUse("en") });

  test("the title column 440 px, 56 px from the round; the content box 1,200 px", async ({
    page,
  }) => {
    await reach(page, "en", "watch");
    const left = page.locator("[data-desktop-practice] h1").locator("..");
    const column = (await left.boundingBox())!;
    const round = (await left.locator("xpath=following-sibling::div[1]").boundingBox())!;
    expect(Math.round(column.width)).toBe(440);
    expect(Math.round(round.x - column.x)).toBe(440 + 56);
    const wrap = (await page.locator("[data-desktop-practice] > div").first().boundingBox())!;
    expect(Math.round(wrap.width)).toBe(1200);
  });
});
