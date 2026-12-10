import { devices, type Page } from "@playwright/test";
import { checkScreen } from "./check-screen";
import { expect, screenUse, test } from "./fixtures";
import { expectMeLinks, reach, type State } from "./me-states";
import { LOCALES, MESSAGES, type Locale } from "./routes";
import { clippedIn, settle } from "./winner-states";

// Your account on desktop (F104; the owner's board "Desktop · Your account", from 1024 px) at 1440, 1280 and 1024 px in
// en and am, each ending in checkScreen() at its width: the title, the profile strip with the smart button (mint) on the
// right, three columns (Play and Money | Help | Account and Log out), the avatar pill current in the top bar, no bottom
// bar. At 1440 the other states: back to the live drop, find a drop, safer play on (Play safe over Help), the language
// sheet, loading and error.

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

/** The desktop page has landed: its mark, the avatar pill current, no bottom bar, the title. */
async function landed(page: Page, locale: Locale) {
  const copy = MESSAGES[locale];
  await expect(page.locator("[data-desktop-me]")).toBeVisible();
  await expect(page.locator('header[data-desktop-bar] a[href="/me/"]')).toHaveAttribute(
    "aria-current",
    "page",
  );
  // One Main landmark: the top bar's (the BottomNav shares its name, and is gone from 1024 px).
  await expect(page.getByRole("navigation", { name: copy.common.navLabel })).toHaveCount(1);
  await expect(page.locator("[data-shell=nav]")).toBeHidden();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(copy.common.account);
}

/** Nothing overflows the window or its box (long Amharic included). */
async function fits(page: Page, screen: Screen) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    screen.width,
  );
  expect(await clippedIn(page, "[data-desktop-me]")).toEqual([]);
}

for (const locale of LOCALES) {
  const copy = MESSAGES[locale];

  for (const screen of WIDTHS) {
    test.describe(`Your account on desktop at ${screen.width} in ${locale} (F104)`, () => {
      test.use({ ...desktopAt(screen), ...screenUse(locale) });

      test(`desk-me-claim-${screen.width}-${locale}`, async ({ page, request }, testInfo) => {
        await reach(page, request, testInfo, locale, "claim");
        await landed(page, locale);
        const strip = page.locator("[data-profile-strip]");
        const smart = strip.locator("[data-smart]");
        await expect(smart).toHaveAttribute("data-smart", "claim");
        // The board's 360 × 68 button on the right of the tiles from 1280; under them, full width, at 1024.
        const [stripBox, smartBox] = [(await strip.boundingBox())!, (await smart.boundingBox())!];
        if (screen.width >= 1280) {
          expect(Math.round(smartBox.width)).toBe(360);
          expect(smartBox.x + smartBox.width).toBeCloseTo(stripBox.x + stripBox.width - 28, 0);
        }
        expect(smartBox.height).toBeGreaterThanOrEqual(68);
        // Three columns side by side; Prize delivery (a claim is open) ends Account.
        const groups = page.locator("[data-desktop-me] h2");
        await expect(groups).toHaveText([
          copy.me.gPlay,
          copy.me.gMoney,
          copy.me.gHelp,
          copy.me.gAccount,
        ]);
        const [play, help, account] = await Promise.all(
          [copy.me.gPlay, copy.me.gHelp, copy.me.gAccount].map(
            async (name) => (await page.getByRole("heading", { name, exact: true }).boundingBox())!,
          ),
        );
        expect(Math.round(play.y)).toBe(Math.round(help.y));
        expect(Math.round(help.y)).toBe(Math.round(account.y));
        expect(help.x).toBeGreaterThan(play.x);
        expect(account.x).toBeGreaterThan(help.x);
        await expect(
          page.getByRole("link", { name: new RegExp(`^${copy.me.prize}`) }),
        ).toBeVisible();
        await expect(page.getByRole("button", { name: copy.me.logout })).toBeVisible();
        await expectMeLinks(page, locale, page.locator("[data-desktop-me]"));
        await fits(page, screen);
        await settle(page);
        await checkScreen(page, testInfo, {
          name: `desk-me-claim-${screen.width}`,
          locale,
          screen,
          fullPage: true,
        });
      });
    });
  }

  test.describe(`Your account on desktop, states at 1440 in ${locale} (F104)`, () => {
    test.use({ ...desktopAt(WIDE), ...screenUse(locale) });

    const STATES: State[] = ["outbid", "find", "safe", "language", "loading", "error"];
    for (const state of STATES) {
      test(`desk-me-${state}-1440-${locale}`, async ({ page, request }, testInfo) => {
        await reach(page, request, testInfo, locale, state);
        if (state === "loading") {
          // The page's own loading under its real title (the first-load skeleton gave way to the chunk).
          await expect(page.locator("[data-desktop-me] [data-me-loading]")).toBeVisible();
          await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
          await page.mouse.move(2, 2);
        } else {
          await expect(page.locator("[data-desktop-me]")).toBeVisible();
          if (state === "safe") {
            await expect(page.locator("[data-desktop-me] h2")).toHaveText([
              copy.me.gPlay,
              copy.me.gMoney,
              copy.me.gSafe,
              copy.me.gHelp,
              copy.me.gAccount,
            ]);
          }
          if (state !== "language") {
            await landed(page, locale);
            await fits(page, WIDE);
          }
          await settle(page);
        }
        await checkScreen(page, testInfo, {
          name: `desk-me-${state}-1440`,
          locale,
          screen: WIDE,
          fullPage: state !== "loading" && state !== "language",
        });
      });
    }
  });
}
