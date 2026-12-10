import { devices, type Page } from "@playwright/test";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { checkScreen } from "./check-screen";
import { codeOf } from "./codes";
import { expect, screenUse, test } from "./fixtures";
import { LOCALES, MESSAGES, presetLocale, type Locale } from "./routes";
import { holdRequests } from "./welcome";
import { clippedIn, settle } from "./winner-states";

// The result on desktop (F107; the owner's boards "Desktop · Result · you won" and "· didn't win", from 1024 px) at
// 1440, 1280 and 1024 px in en and am, each ending in checkScreen() at its width (AC1): won (the dark card, What happens
// now, Confirm delivery details, every bid) and didn't win (the card, Find your next drop, every bid, Your next chance);
// My drops the top bar's section, no bottom bar, no phone page beside it. At 1440 the other states: the prize claimed,
// safer play on (Take it easy), cancelled, no winner, not decided yet and loading.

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

type State =
  "won" | "lost" | "won-claimed" | "lost-safer" | "cancelled" | "no-winner" | "pending" | "loading";

const ID: Record<State, string> = {
  won: FIXTURE_IDS.won,
  lost: FIXTURE_IDS.lost,
  "won-claimed": FIXTURE_IDS.won,
  "lost-safer": FIXTURE_IDS.lost,
  cancelled: FIXTURE_IDS.cancelled,
  "no-winner": FIXTURE_IDS.noWinner,
  pending: FIXTURE_IDS.galaxy,
  loading: FIXTURE_IDS.lost,
};

const page$ = (page: Page) => page.locator("[data-desktop-result]");

/** Opens the result of `state`'s drop as Selam_42; the claimed prize set on the mock while the result's read is held. */
async function openResult(page: Page, locale: Locale, state: State) {
  await presetLocale(page, locale);
  if (state === "lost-safer") {
    // Every `/config` answer says safer play is on (hidden in phase 1), for the page's life.
    await page.addInitScript(() => {
      const send = window.fetch.bind(window);
      window.fetch = async (input, init) => {
        const request = new Request(input, init);
        const response = await send(request);
        if (!new URL(request.url).pathname.endsWith("/config") || !response.ok) return response;
        const config = (await response.json()) as { flags: Record<string, boolean> };
        config.flags.saferPlay = true;
        return new Response(JSON.stringify(config), {
          status: response.status,
          headers: response.headers,
        });
      };
    });
  }
  const held =
    state === "won-claimed" || state === "loading" ? await holdRequests(page, "/result") : null;
  await page.goto(`/drop/result/?code=${codeOf(ID[state])}`);
  if (state === "won-claimed") {
    await held!.held();
    await page.waitForFunction(() => window.__dropMocks?.ready === true);
    await page.evaluate((id) => {
      window.__dropMocks!.db.results[id]!.status = "FULFILLED";
    }, FIXTURE_IDS.won);
    await held!.release();
  }
  if (state === "loading") await held!.held();
}

/** The desktop page has landed: its mark, the top bar with My drops its section, no bottom bar, no phone page. */
async function landed(page: Page, locale: Locale, kind: string) {
  const copy = MESSAGES[locale];
  await expect(page$(page)).toHaveAttribute("data-desktop-result", kind);
  const bar = page.locator("header[data-desktop-bar]");
  await expect(
    bar.getByRole("link", { name: copy.common.navMyDrops, exact: true }),
  ).toHaveAttribute("aria-current", "true");
  await expect(page.getByRole("navigation", { name: copy.common.navLabel })).toHaveCount(1);
  await expect(page.locator("[data-shell=nav]")).toBeHidden();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(copy.result.title);
  // The phone page's back bar isn't drawn beside it.
  await expect(page.getByRole("link", { name: copy.common.back })).toHaveCount(0);
}

/** Nothing overflows the window or its box (long Amharic included). */
async function fits(page: Page, screen: Screen) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    screen.width,
  );
  expect(await clippedIn(page, "[data-desktop-result]")).toEqual([]);
}

for (const locale of LOCALES) {
  const copy = MESSAGES[locale];

  for (const screen of WIDTHS) {
    test.describe(`the result on desktop at ${screen.width} in ${locale} (F107 AC1)`, () => {
      test.use({ ...desktopAt(screen), ...screenUse(locale) });

      test(`desk-result-won-${screen.width}-${locale}`, async ({ page }, testInfo) => {
        await openResult(page, locale, "won");
        await landed(page, locale, "won");
        const p = page$(page);
        const code = codeOf(FIXTURE_IDS.won);
        await expect(p.locator("[data-won] h2")).toBeVisible();
        // Prize worth, You spent (the server's ETB 15) and Players; the entry + bids line adds up to it.
        await expect(p.locator("[data-tile]")).toHaveCount(3);
        await expect(p.locator('[data-tile="spent"] dd')).toHaveText("ETB 15");
        await expect(p.locator("[data-spent-note]")).toBeVisible();
        const next = p.locator("[data-next]");
        // The board's call and delivery lines (the owner's "Yes, use it", 10 Dec 2026).
        await expect(next.locator("ol li")).toHaveCount(3);
        await expect(next.locator("ol li").nth(1)).toContainText(copy.resultStates.desk.callT);
        await expect(next.locator("ol li").nth(2)).toContainText(copy.resultStates.desk.deliveryB);
        await expect(
          next.getByRole("link", { name: copy.resultStates.desk.confirm }),
        ).toHaveAttribute("href", `/claim/?code=${code}`);
        await expect(
          next.getByRole("button", { name: copy.resultStates.desk.share }),
        ).toBeVisible();
        await expect(p.locator("[data-log]")).toHaveAttribute("href", `/winner/?code=${code}`);
        // The support row under the card (a carry-over the board omits: plan D15).
        await expect(p.getByRole("link", { name: /\?/ }).last()).toBeVisible();
        // The card and the aside side by side, 32 px apart; the content box 1,200 px from 1280, 48 px each side below.
        const card = (await p.locator("[data-won]").boundingBox())!;
        const aside = (await next.boundingBox())!;
        expect(Math.round(aside.y)).toBe(Math.round(card.y));
        expect(Math.round(aside.x - (card.x + card.width))).toBe(32);
        const wrap = (await page.locator("[data-desktop-result] > div").boundingBox())!;
        expect(Math.round(wrap.width)).toBe(screen.width >= 1280 ? 1200 : screen.width - 96);
        for (const target of [
          next.getByRole("link", { name: copy.resultStates.desk.confirm }),
          next.getByRole("button", { name: copy.resultStates.desk.share }),
          p.locator("[data-log]"),
        ]) {
          expect((await target.boundingBox())!.height).toBeGreaterThanOrEqual(48);
        }
        await fits(page, screen);
        await settle(page);
        await checkScreen(page, testInfo, {
          name: `desk-result-won-${screen.width}`,
          locale,
          screen,
          fullPage: true,
        });
      });

      test(`desk-result-lost-${screen.width}-${locale}`, async ({ page }, testInfo) => {
        await openResult(page, locale, "lost");
        await landed(page, locale, "lost");
        const p = page$(page);
        await expect(p.locator("[data-lost] h2")).toContainText("Abel_77");
        // The winner's ETB 63, the user's own ETB 22 and 1 bid, the wallet's ETB 85.
        await expect(p.locator("[data-winner-spent]")).toContainText("ETB 63");
        await expect(p.locator('[data-tile="spent"] dd')).toHaveText("ETB 22");
        await expect(p.locator('[data-tile="bids"] dd')).toHaveText("1");
        await expect(p.locator("[data-balance]")).toContainText("ETB 85");
        await expect(p.locator("[data-find]")).toHaveAttribute("href", "/drops/");
        await expect(p.locator("[data-log]")).toHaveAttribute(
          "href",
          `/winner/?code=${codeOf(FIXTURE_IDS.lost)}`,
        );
        // Phase 1: no Take it easy.
        await expect(p.locator("[data-easy]")).toHaveCount(0);
        await expect(p.locator("[data-next-chance] li")).not.toHaveCount(0);
        for (const target of [p.locator("[data-find]"), p.locator("[data-log]")]) {
          expect((await target.boundingBox())!.height).toBeGreaterThanOrEqual(48);
        }
        await fits(page, screen);
        await settle(page);
        await checkScreen(page, testInfo, {
          name: `desk-result-lost-${screen.width}`,
          locale,
          screen,
          fullPage: true,
        });
      });
    });
  }

  test.describe(`the result on desktop, states at 1440 in ${locale} (F107)`, () => {
    test.use({ ...desktopAt(WIDE), ...screenUse(locale) });

    test(`desk-result-won-claimed-1440-${locale}`, async ({ page }, testInfo) => {
      await openResult(page, locale, "won-claimed");
      await landed(page, locale, "won");
      const next = page$(page).locator("[data-next]");
      await expect(next.locator("ol")).toHaveCount(0);
      await expect(next.getByRole("link", { name: copy.claim.status })).toHaveAttribute(
        "href",
        `/claim/status/?code=${codeOf(FIXTURE_IDS.won)}`,
      );
      await settle(page);
      await checkScreen(page, testInfo, {
        name: "desk-result-won-claimed-1440",
        locale,
        screen: WIDE,
      });
    });

    test(`desk-result-lost-safer-1440-${locale}`, async ({ page }, testInfo) => {
      await openResult(page, locale, "lost-safer");
      await landed(page, locale, "lost");
      await expect(page$(page).locator("[data-easy]")).toHaveAttribute("href", "/me/limits/");
      await fits(page, WIDE);
      await settle(page);
      await checkScreen(page, testInfo, {
        name: "desk-result-lost-safer-1440",
        locale,
        screen: WIDE,
        fullPage: true,
      });
    });

    test(`desk-result-cancelled-1440-${locale}`, async ({ page }, testInfo) => {
      await openResult(page, locale, "cancelled");
      await landed(page, locale, "cancelled");
      await expect(
        page$(page).locator("[data-desktop-state]").getByText(copy.resultStates.cancelTitle),
      ).toBeVisible();
      await fits(page, WIDE);
      await settle(page);
      await checkScreen(page, testInfo, {
        name: "desk-result-cancelled-1440",
        locale,
        screen: WIDE,
      });
    });

    test(`desk-result-no-winner-1440-${locale}`, async ({ page }, testInfo) => {
      await openResult(page, locale, "no-winner");
      await landed(page, locale, "noWinner");
      await expect(
        page$(page).locator("[data-desktop-state]").getByText(copy.resultStates.noBody),
      ).toBeVisible();
      await fits(page, WIDE);
      await settle(page);
      await checkScreen(page, testInfo, {
        name: "desk-result-no-winner-1440",
        locale,
        screen: WIDE,
      });
    });

    test(`desk-result-pending-1440-${locale}`, async ({ page }, testInfo) => {
      await openResult(page, locale, "pending");
      await landed(page, locale, "pending");
      await expect(
        page$(page).locator("[data-desktop-state]").getByText(copy.result.pendingTitle),
      ).toBeVisible();
      await page.mouse.move(2, 2);
      await checkScreen(page, testInfo, { name: "desk-result-pending-1440", locale, screen: WIDE });
    });

    test(`desk-result-loading-1440-${locale}`, async ({ page }, testInfo) => {
      // The result's read held: the desktop skeleton, never the phone's.
      await openResult(page, locale, "loading");
      await expect(page.locator('[data-desktop-skeleton="result"]')).toBeVisible();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(copy.result.title);
      await expect(page.locator("[data-shell=nav]")).toBeHidden();
      await page.mouse.move(2, 2);
      await checkScreen(page, testInfo, { name: "desk-result-loading-1440", locale, screen: WIDE });
    });
  });
}
