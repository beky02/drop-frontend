import { devices, type APIRequestContext, type Page, type TestInfo } from "@playwright/test";
import type {} from "../packages/api/src/mocks/browser";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { bridgeIs } from "./auth";
import { checkScreen } from "./check-screen";
import {
  addisAt,
  boardWeek,
  liveLobby,
  moreWeek,
  setWeek,
  tonightAt,
  type Extra,
  type Setup,
} from "./drops-week";
import { expect, screenUse, test } from "./fixtures";
import { LOCALES, MESSAGES, presetLocale, type Locale } from "./routes";
import { holdRequests } from "./welcome";

// F94: All drops on desktop (the owner's boards "All drops" and "All drops · guest", 1440 px) at 1440, 1280, 1100 and
// 1024 px, the phone page centred at 768, and another page keeping its column, in en and am, each ending in
// checkScreen() at its width (the whole page). AC1 (the boards, every state), AC2 (768), AC3 (the sticky sidebar stops
// before the footer), AC5 (side by side; 4 tiles across at 1440, 3 at 1100), AC6 (one strong button, no bell, no guest
// clock), AC7 (the signed-in top bar on /drops; Me keeps the column: /winners has its own desktop page since F100). F92's week (drops-week.ts) as the board's:
// the Galaxy live and joined (4 bids, outbid), the TV tonight, a blender, a phone (joined) and two kits later.

type Screen = { width: number; height: number };
const WIDE: Screen = { width: 1440, height: 900 };
const WIDTHS: Screen[] = [
  WIDE,
  { width: 1280, height: 900 },
  { width: 1100, height: 800 },
  { width: 1024, height: 800 },
];
const TABLET: Screen = { width: 768, height: 1024 };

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

const STATES = [
  "signed",
  "guest",
  "notjoined",
  "kits",
  "stacked",
  "days",
  "loading",
  "error",
  "offline",
  "empty",
  "nothing",
] as const;
type State = (typeof STATES)[number];

/** A second drop tonight, half an hour after the TV (no live drop: Tonight alone, two cards, its own row). */
function secondTonight(nowMs: number): Extra[] {
  const tv = Date.parse(tonightAt(nowMs));
  const lastToday = Date.parse(addisAt(nowMs, 0, 23, 59));
  return [
    {
      id: "00000000-0000-4000-8000-0000000f9411",
      code: "DR-F94T1",
      name: "Hisense fridge, 300 L",
      startAt: new Date(Math.min(tv + 30 * 60_000, lastToday)).toISOString(),
      category: "APPLIANCE",
      price: 3_500_000,
      players: 410,
    },
  ];
}

function setupFor(state: State, nowMs: number): Setup {
  // The signed-in board: the Galaxy joined, the TV not (its soft Join), the phone later in the week joined.
  const base: Setup = {
    extras: boardWeek(nowMs),
    tvAt: tonightAt(nowMs),
    tvJoined: false,
    galaxyJoined: true,
    noDrops: false,
  };
  switch (state) {
    case "guest":
      return { ...base, galaxyJoined: false };
    case "notjoined":
      return { ...base, galaxyJoined: false, tvJoined: true };
    case "stacked":
      return { ...base, extras: [...secondTonight(nowMs), ...boardWeek(nowMs)], noLive: true };
    case "days":
      return { ...base, extras: [...boardWeek(nowMs), ...moreWeek(nowMs)] };
    case "empty":
      return { ...base, extras: boardWeek(nowMs).filter((extra) => !extra.kit) };
    case "nothing":
      return { ...base, extras: [], noDrops: true };
    default:
      return base;
  }
}

/** Every picture painted: the page scrolled through once (the tiles' lazy pictures), then back to the top. */
async function settleImages(page: Page) {
  await page.evaluate(async () => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += window.innerHeight / 2) {
      window.scrollTo(0, y);
      await new Promise((done) => setTimeout(done, 50));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForFunction(() =>
    [...document.images]
      .filter((image) => image.checkVisibility({ visibilityProperty: true }))
      .every((image) => image.complete),
  );
}

async function reach(
  page: Page,
  request: APIRequestContext,
  testInfo: TestInfo,
  locale: Locale,
  state: State,
) {
  const copy = MESSAGES[locale].drops;
  const setup = setupFor(state, Date.now());
  const guest = state === "guest";
  await liveLobby(
    page,
    request,
    testInfo,
    { atMs: Date.parse(setup.tvAt!), joined: setup.tvJoined && !guest },
    setup.galaxyJoined && !guest ? { bidsUsed: 4, isLeader: false } : undefined,
  );
  await presetLocale(page, locale);
  if (guest) await bridgeIs(page, "outside");
  if (state === "offline" || state === "error") {
    await page.addInitScript(
      (value) => window.sessionStorage.setItem("drop.mocks", JSON.stringify([value])),
      state === "offline" ? "drops:NETWORK" : "drops:FORBIDDEN",
    );
  }
  const held = await holdRequests(page, "/drops");
  await page.goto(state === "empty" ? "/drops/?type=kit" : "/drops/");
  await held.held();
  await expect(page.locator("[data-desktop-drops]")).toBeVisible();
  if (state === "loading") {
    await expect(page.locator("[data-desktop-drops] [aria-busy=true]")).toBeVisible();
    return;
  }
  await page.evaluate(setWeek, [setup, FIXTURE_IDS] as const);
  await held.release();
  if (state === "offline") {
    await expect(
      page.getByRole("heading", { name: MESSAGES[locale].states.offTitle }),
    ).toBeVisible();
    await page.context().setOffline(true);
    return;
  }
  if (state === "error") {
    await expect(page.getByText(copy.errorBody)).toBeVisible();
    return;
  }
  await expect(
    page.getByRole("group", { name: copy.show }).or(page.getByText(copy.nothing)),
  ).toBeVisible();
  if (state === "kits") {
    // The filter row, as a click: the URL follows (replaced), every section the kits alone.
    await page
      .getByRole("group", { name: copy.show })
      .getByRole("button", { name: new RegExp(`^${copy.chip.kit} `) })
      .click();
    await expect(page).toHaveURL(/\/drops\/\?type=kit$/);
    await expect(page.getByRole("region", { name: copy.liveNow })).toHaveCount(0);
  }
  // A signed-in live card on screen: its clock from the fake server's first message.
  const live = page.getByRole("region", { name: copy.liveNow });
  if (!guest && (await live.count()) > 0) {
    await expect(live.locator("[data-digits]").first()).toHaveText(/^\d+:\d\d$/, {
      timeout: 10_000,
    });
  }
  await settleImages(page);
  await page.mouse.move(2, 2);
}

const box = async (page: Page, selector: string) => (await page.locator(selector).boundingBox())!;

for (const locale of LOCALES) {
  const copy = MESSAGES[locale];

  for (const screen of WIDTHS) {
    test.describe(`All drops on desktop at ${screen.width} in ${locale} (F94 AC1, AC5)`, () => {
      test.use({ ...desktopAt(screen), ...screenUse(locale) });

      for (const state of ["signed", "guest"] as const) {
        test(`desk-drops-${state}-${screen.width}-${locale}`, async ({
          page,
          request,
        }, testInfo) => {
          await reach(page, request, testInfo, locale, state);
          // The content box: 1,200 px from 1280, 48 px each side below; the 280 px sidebar, 32 px, the main column.
          const wrap = await box(page, "[data-desktop-drops] > div");
          expect(Math.round(wrap.width)).toBe(screen.width >= 1280 ? 1200 : screen.width - 96);
          const aside = await box(page, "[data-sidebar]");
          expect(Math.round(aside.width)).toBe(280);
          // Live now and Tonight side by side: the same top, Tonight to the right.
          const liveNow = await page
            .getByRole("region", { name: copy.drops.liveNow })
            .boundingBox();
          const tonight = await page
            .getByRole("region", { name: copy.drops.tonight })
            .boundingBox();
          expect(Math.round(liveNow!.y)).toBe(Math.round(tonight!.y));
          expect(tonight!.x).toBeGreaterThan(liveNow!.x + liveNow!.width);
          expect(Math.round(liveNow!.x)).toBe(Math.round(aside.x + 280 + 32));
          // The week's tiles: 4 across from 1200 px, 3 below (one row's tops alike).
          const tops = await page
            .getByRole("region", { name: copy.drops.later })
            .locator("li")
            .evaluateAll((items) =>
              items.map((item) => Math.round(item.getBoundingClientRect().top)),
            );
          const across = screen.width >= 1200 ? 4 : 3;
          expect(tops.filter((top) => top === tops[0])).toHaveLength(Math.min(across, tops.length));
          await checkScreen(page, testInfo, {
            name: `desk-drops-${state}-${screen.width}`,
            locale,
            screen,
            fullPage: true,
          });
        });
      }
    });
  }

  test.describe(`All drops on desktop, every state, at 1440 in ${locale} (F94 AC1)`, () => {
    test.use({ ...desktopAt(WIDE), ...screenUse(locale) });

    for (const state of STATES.filter((s) => s !== "signed" && s !== "guest")) {
      test(`desk-drops-${state}-1440-${locale}`, async ({ page, request }, testInfo) => {
        await reach(page, request, testInfo, locale, state);
        if (state === "stacked") {
          // No live drop, two tonight: Tonight its own row of two columns.
          const cards = page.getByRole("region", { name: copy.drops.tonight }).getByRole("article");
          await expect(cards).toHaveCount(2);
          const [a, b] = [(await cards.nth(0).boundingBox())!, (await cards.nth(1).boundingBox())!];
          expect(Math.round(a.y)).toBe(Math.round(b.y));
        }
        await checkScreen(page, testInfo, {
          name: `desk-drops-${state}-1440`,
          locale,
          screen: WIDE,
          fullPage: true,
        });
      });
    }

    test(`AC3: the sidebar sticks under the top bar and stops before the footer (${locale})`, async ({
      page,
      request,
    }, testInfo) => {
      await reach(page, request, testInfo, locale, "days");
      const aside = page.locator("[data-sidebar]");
      await page.evaluate(() => window.scrollTo(0, 700));
      await expect.poll(async () => Math.round((await aside.boundingBox())!.y)).toBe(100);
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      const footer = (await page.locator("[data-desktop-footer]").boundingBox())!;
      const end = (await aside.boundingBox())!;
      expect(end.y + end.height).toBeLessThanOrEqual(footer.y);
      expect(Math.round(end.y)).toBeLessThan(100);
    });

    /** The page's mint buttons (the strong look), by their fill: the cards' and Sign up free's. */
    const strong = (page: Page) =>
      page
        .locator("main")
        .evaluate((main) =>
          [...main.querySelectorAll<HTMLElement>("a, button")]
            .filter((el) => getComputedStyle(el).backgroundColor === "rgb(34, 221, 176)")
            .map((el) => el.textContent?.replace(/\u00a0/g, " ")),
        );

    test(`AC6: signed in, one strong button (the first live card's) and no bell (${locale})`, async ({
      page,
      request,
    }, testInfo) => {
      await reach(page, request, testInfo, locale, "signed");
      expect(await strong(page)).toEqual([copy.home.backLive]);
      await expect(page.locator("main").getByRole("link", { name: /remind/i })).toHaveCount(0);
      await expect(page.locator("main").getByRole("button", { name: /remind/i })).toHaveCount(0);
    });

    test(`AC6: signed in, the live drop not joined: its Join the one strong button (${locale})`, async ({
      page,
      request,
    }, testInfo) => {
      await reach(page, request, testInfo, locale, "notjoined");
      const live = page.getByRole("region", { name: copy.drops.liveNow });
      const join = (await live.getByRole("link", { name: /ETB 10/ }).textContent())!;
      expect(await strong(page)).toEqual([join.replace(/\u00a0/g, " ")]);
    });

    test(`AC6: a guest's Joins soft, no clock, Sign up free the one strong button (${locale})`, async ({
      page,
      request,
    }, testInfo) => {
      await reach(page, request, testInfo, locale, "guest");
      expect(await strong(page)).toEqual([copy.drops.signUp]);
      const live = page.getByRole("region", { name: copy.drops.liveNow });
      await expect(live.locator("[data-digits]")).toHaveCount(0);
      await expect(live.getByRole("button", { name: /ETB 10/ })).toHaveClass(/bg-mint-soft/);
    });

    test(`AC6: cards lift and links underline on hover; everything clickable has the pointer (${locale})`, async ({
      page,
      request,
    }, testInfo) => {
      await reach(page, request, testInfo, locale, "signed");
      const notPointer = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('a[href], button, [role="button"]')]
          .filter((el) => el.checkVisibility() && getComputedStyle(el).cursor !== "pointer")
          .map((el) => el.outerHTML.slice(0, 120)),
      );
      expect(notPointer).toEqual([]);
      const tile = page.getByRole("region", { name: copy.drops.later }).locator("article").first();
      const rest = await tile.evaluate((el) => getComputedStyle(el).boxShadow);
      await tile.hover();
      await expect.poll(() => tile.evaluate((el) => getComputedStyle(el).boxShadow)).not.toBe(rest);
      const how = page.locator("[data-trust]").getByRole("link");
      await how.hover();
      await expect
        .poll(() => how.evaluate((el) => getComputedStyle(el).textDecorationLine))
        .toBe("underline");
    });

    test(`AC7: the signed-in top bar on /drops (${locale})`, async ({
      page,
      request,
    }, testInfo) => {
      await reach(page, request, testInfo, locale, "signed");
      const bar = page.locator("header[data-desktop-bar]");
      const nav = bar.getByRole("navigation", { name: copy.common.navLabel });
      await expect(nav.getByRole("link")).toHaveText([
        copy.common.navHome,
        copy.common.navDrops,
        copy.common.navWinners,
        copy.common.navMyDrops,
      ]);
      await expect(
        nav.getByRole("link", { name: copy.common.navDrops, exact: true }),
      ).toHaveAttribute("aria-current", "page");
      await expect(
        bar.getByRole("link", { name: new RegExp(`^${copy.common.account}, `) }),
      ).toHaveAttribute("href", "/me/");
      await expect(bar.locator('a[href="/me/notifications/"]')).toBeVisible();
      await expect(bar.locator('a[href="/me/wallet/"]')).toContainText("ETB");
      // No BottomNav, no phone header: one Main landmark, one banner.
      await expect(page.getByRole("navigation", { name: copy.common.navLabel })).toHaveCount(1);
      await expect(page.getByRole("banner")).toHaveCount(1);
    });

    test(`AC7: another page keeps the phone layout in its column, signed in (${locale})`, async ({
      page,
    }, testInfo) => {
      await presetLocale(page, locale);
      // Notifications (no desktop page; Me has had one since F104): its back bar, no desktop top bar.
      await page.goto("/me/notifications/");
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.locator("header[data-desktop-bar]")).toHaveCount(0);
      // Its banner spans the column.
      const main = (await page.getByRole("banner").boundingBox())!;
      const left = (WIDE.width - 480) / 2;
      expect(Math.round(main.x)).toBeGreaterThanOrEqual(left);
      expect(Math.round(main.x + main.width)).toBeLessThanOrEqual(left + 480);
      await page.mouse.move(2, 2);
      await checkScreen(page, testInfo, { name: "desk-notifications-1440", locale, screen: WIDE });
    });
  });

  test.describe(`768 in ${locale}: the phone Drops in the 480 px column (F94 AC2)`, () => {
    test.use({ ...desktopAt(TABLET), ...screenUse(locale) });

    test(`desk-drops-768-${locale}`, async ({ page, request }, testInfo) => {
      const setup = setupFor("signed", Date.now());
      await liveLobby(
        page,
        request,
        testInfo,
        { atMs: Date.parse(setup.tvAt!), joined: false },
        { bidsUsed: 4, isLeader: false },
      );
      await presetLocale(page, locale);
      const held = await holdRequests(page, "/drops");
      await page.goto("/drops/");
      await held.held();
      await page.evaluate(setWeek, [setup, FIXTURE_IDS] as const);
      await held.release();
      await expect(page.getByRole("group", { name: copy.drops.filterLabel })).toBeVisible();
      await expect(page.locator("[data-desktop-drops]")).toHaveCount(0);
      await expect(page.locator("header[data-desktop-bar]")).toHaveCount(0);
      const left = (TABLET.width - 480) / 2;
      const nav = (await page.locator("[data-shell=nav] > nav").boundingBox())!;
      expect([Math.round(nav.x), Math.round(nav.width)]).toEqual([left, 480]);
      const main = (await page.locator("main").boundingBox())!;
      expect(Math.round(main.x)).toBeGreaterThanOrEqual(left);
      expect(Math.round(main.x + main.width)).toBeLessThanOrEqual(left + 480);
      await page.mouse.move(2, 2);
      await checkScreen(page, testInfo, { name: "desk-drops-768", locale, screen: TABLET });
    });
  });
}
