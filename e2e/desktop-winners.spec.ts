import { devices, type Locator, type Page } from "@playwright/test";
import type {} from "../packages/api/src/mocks/browser";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { bridgeIs } from "./auth";
import { checkScreen } from "./check-screen";
import { expect, screenUse, test } from "./fixtures";
import { LOCALES, MESSAGES, presetLocale, type Locale } from "./routes";
import { holdRequests } from "./welcome";

// F100: Winners on desktop (the owner's boards "Desktop · Winners" and "Desktop · Winners · guest") at 1440, 1280 and
// 1024 px in en and am, each ending in checkScreen() at its width (AC1): the header, the cards three across, the band,
// no stats and no chips (F100b). At 1440: loading, no winners, the error and offline states, and many winners with Show
// more (AC5); Show more by cursor (AC3); a card opening its result (AC4); the exported HTML's desktop shape with JS off
// and no jump from the skeleton to the cards (AC5, F98's pattern); the phone Winners in the 480 px column at 768 (AC6;
// 360 is e2e/winners.spec.ts, unchanged). The mock build's winners, set on its db while `/winners` is held.

type Screen = { width: number; height: number };
const WIDE: Screen = { width: 1440, height: 900 };
const WIDTHS: Screen[] = [WIDE, { width: 1280, height: 900 }, { width: 1024, height: 800 }];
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

/** A winner the board shows: its handle, mask (null: not opted in), spend in birr, delivered or not, and its prize. */
type Row = {
  handle: string;
  mask: string | null;
  spent: number;
  delivered: boolean;
  prize: "tv" | "phone";
};

/** The board's six (handles, masks and spends as drawn), on the mock's two prizes; one keeps their number hidden. */
const BOARD: Row[] = [
  { handle: "Hana_08", mask: "+251 9•• ••• •21", spent: 38, delivered: false, prize: "phone" },
  { handle: "Yonas_12", mask: "+251 9•• ••• •33", spent: 73, delivered: true, prize: "tv" },
  { handle: "Liya_31", mask: null, spent: 20, delivered: true, prize: "tv" },
  { handle: "Dawit_5", mask: "+251 9•• ••• •07", spent: 53, delivered: true, prize: "phone" },
  { handle: "Ruth_88", mask: "+251 9•• ••• •64", spent: 28, delivered: true, prize: "phone" },
  { handle: "Bini_3", mask: "+251 9•• ••• •12", spent: 98, delivered: true, prize: "tv" },
];

/** 25 winners (pages of 20): the board's six, then copies. */
const MANY: Row[] = Array.from({ length: 25 }, (_, i) => ({
  ...BOARD[i % BOARD.length]!,
  handle: `${BOARD[i % BOARD.length]!.handle.split("_")[0]}_${i + 10}`,
}));

/** Sets the mock's winners to `rows`, newest first (the sample's own two left out). Runs in the page. */
function setWinners({ rows, ids }: { rows: Row[]; ids: typeof FIXTURE_IDS }) {
  const db = window.__dropMocks!.db;
  const base = { tv: ids.lost, phone: ids.won } as const;
  const closedAt = Date.parse(db.results[ids.lost]!.closedAt!);
  for (const result of Object.values(db.results)) result.winnerHandle = null;
  rows.forEach((row, i) => {
    const id = `d0000000-0000-4000-8000-${String(910000000000 + i)}`;
    db.drops[id] = { ...db.drops[base[row.prize]]!, id, code: `DR-${String(10000 + i)}` };
    db.results[id] = {
      ...db.results[base[row.prize]]!,
      dropId: id,
      status: row.delivered ? "FULFILLED" : "AWARDED",
      winnerHandle: row.handle,
      winnerPhoneMask: row.mask,
      winnerBidsUsed: 3,
      winnerSpentSantim: row.spent * 100,
      closedAt: new Date(closedAt - i * 3_600_000).toISOString(),
      mine: null,
    };
  });
}

type Setup = { guest?: boolean; rows?: Row[] | "none"; scenarios?: string[] };

/** Opens `/winners/` in `locale` (the mock user, or a guest outside telebirr), with `rows` set while the read is held. */
async function open(page: Page, locale: Locale, { guest = false, rows, scenarios }: Setup = {}) {
  await presetLocale(page, locale);
  if (guest) await bridgeIs(page, "outside");
  if (scenarios) {
    await page.addInitScript(
      (value) => window.sessionStorage.setItem("drop.mocks", JSON.stringify(value)),
      scenarios,
    );
  }
  const held = rows ? await holdRequests(page, "/winners") : null;
  await page.goto("/winners/");
  if (held && rows) {
    await held.held();
    await page.waitForFunction(() => window.__dropMocks?.ready === true);
    await page.evaluate(setWinners, { rows: rows === "none" ? [] : rows, ids: FIXTURE_IDS });
    await held.release();
  }
}

/** The page has landed: the desktop page with `count` cards, the right top bar, the photos painted, fonts ready. */
async function landed(page: Page, locale: Locale, guest: boolean, count: number) {
  await expect(page.locator("[data-desktop-winners]")).toBeVisible();
  await expect(page.locator("[data-winner-card]")).toHaveCount(count);
  const bar = page.locator("header[data-desktop-bar]");
  await expect(bar).toBeVisible();
  await expect(bar.getByText(MESSAGES[locale].home.signIn, { exact: true })).toHaveCount(
    guest ? 1 : 0,
  );
  await settle(page);
}

async function settle(page: Page) {
  await page.waitForFunction(() =>
    [...document.images]
      .filter((image) => image.getBoundingClientRect().top < window.innerHeight)
      .every((image) => image.complete && image.naturalWidth > 0),
  );
  await page.evaluate(() => document.fonts.ready);
  await page.mouse.move(2, 2);
}

const box = async (locator: Locator) => (await locator.boundingBox())!;

for (const locale of LOCALES) {
  const copy = MESSAGES[locale];

  for (const screen of WIDTHS) {
    test.describe(`Winners on desktop at ${screen.width} in ${locale} (F100 AC1)`, () => {
      test.use({ ...desktopAt(screen), ...screenUse(locale) });

      for (const state of ["signed", "guest"] as const) {
        test(`desk-winners-${state}-${screen.width}-${locale}`, async ({ page }, testInfo) => {
          const guest = state === "guest";
          await open(page, locale, { guest, rows: BOARD });
          await landed(page, locale, guest, 6);
          // The content box: 1,200 px from 1280, 48 px each side below, centred.
          const wrap = await box(page.locator("[data-desktop-winners] > div").last());
          expect(Math.round(wrap.width)).toBe(screen.width >= 1280 ? 1200 : screen.width - 96);
          expect(Math.round(wrap.x)).toBe(Math.round((screen.width - wrap.width) / 2));
          // The header: "Winners" and the board's line; no number cards, no chips (F100b).
          await expect(page.getByRole("heading", { level: 1 })).toHaveText(copy.common.navWinners);
          await expect(page.getByText(copy.winners.desk.sub)).toBeVisible();
          await expect(page.locator("[data-desktop-winners] [aria-pressed]")).toHaveCount(0);
          // Winners current in the top bar.
          await expect(
            page
              .locator("header[data-desktop-bar]")
              .getByRole("link", { name: copy.common.navWinners }),
          ).toHaveAttribute("aria-current", "page");
          // Three across, 24 px apart, the 170 px stage; the second row under the first.
          const cards = page.locator("[data-winner-card]");
          const [a, b, c, d] = await Promise.all([0, 1, 2, 3].map((i) => box(cards.nth(i))));
          const width = (wrap.width - 48) / 3;
          for (const card of [a!, b!, c!]) {
            expect(Math.abs(card.width - width)).toBeLessThanOrEqual(1);
            expect(Math.round(card.y)).toBe(Math.round(a!.y));
          }
          expect(Math.round(b!.x - (a!.x + a!.width))).toBe(24);
          expect(Math.round(d!.x)).toBe(Math.round(a!.x));
          expect(Math.round(d!.y - (a!.y + a!.height))).toBe(24);
          expect(Math.round((await box(cards.first().locator("> span").first())).height)).toBe(170);
          // The band under the cards, its link to Fairness.
          await expect(
            page.locator("[data-check-band]").getByRole("link", { name: copy.winners.desk.logCta }),
          ).toHaveAttribute("href", "/fairness/");
          // Nothing clipped or wider than the window (long Amharic at 1024 included): every box in a card and the band
          // holds its text.
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth),
          ).toBeLessThanOrEqual(screen.width);
          const clipped = await page
            .locator("[data-winner-card] *, [data-check-band] *")
            .evaluateAll((nodes) =>
              nodes
                .filter((node): node is HTMLElement => node instanceof HTMLElement)
                .filter((node) => !node.closest(".sr-only"))
                .filter((node) => node.clientWidth > 0 && node.scrollWidth > node.clientWidth + 1)
                .map((node) => node.textContent?.slice(0, 40)),
            );
          expect(clipped).toEqual([]);
          await checkScreen(page, testInfo, {
            name: `desk-winners-${state}-${screen.width}`,
            locale,
            screen,
            fullPage: true,
          });
        });
      }
    });
  }

  test.describe(`Winners on desktop, states at 1440 in ${locale} (F100 AC5)`, () => {
    test.use({ ...desktopAt(WIDE), ...screenUse(locale) });

    test(`desk-winners-loading-1440-${locale}`, async ({ page }, testInfo) => {
      await presetLocale(page, locale);
      const held = await holdRequests(page, "/winners");
      await page.goto("/winners/");
      await held.held();
      await expect(page.locator("[data-desktop-winners]")).toBeVisible();
      await expect(page.locator("[data-desktop-winners] [data-card-skeleton]")).toHaveCount(6);
      await expect(page.locator("[data-check-band]")).toHaveCount(0);
      // No slow note (plan D11: G1's only line names drops).
      await expect(page.locator("[data-slow-note]")).toHaveCount(0);
      await page.mouse.move(2, 2);
      await checkScreen(page, testInfo, {
        name: "desk-winners-loading-1440",
        locale,
        screen: WIDE,
      });
      await held.release();
      await expect(page.locator("[data-winner-card]")).not.toHaveCount(0);
    });

    test(`desk-winners-more-1440-${locale}`, async ({ page }, testInfo) => {
      await open(page, locale, { rows: MANY });
      await landed(page, locale, false, 20);
      const more = page.getByRole("button", { name: copy.winners.desk.more });
      await more.scrollIntoViewIfNeeded();
      await settle(page);
      await checkScreen(page, testInfo, { name: "desk-winners-more-1440", locale, screen: WIDE });
    });

    test(`desk-winners-empty-1440-${locale}`, async ({ page }, testInfo) => {
      await open(page, locale, { rows: "none" });
      await expect(page.getByText(copy.winners.empty)).toBeVisible();
      await expect(page.getByRole("link", { name: copy.winners.desk.seeAll })).toHaveAttribute(
        "href",
        "/drops/",
      );
      await expect(page.locator("[data-check-band]")).toBeVisible();
      await settle(page);
      await checkScreen(page, testInfo, {
        name: "desk-winners-empty-1440",
        locale,
        screen: WIDE,
        fullPage: true,
      });
    });

    test(`desk-winners-error-1440-${locale}`, async ({ page }, testInfo) => {
      await open(page, locale, { scenarios: ["winners:INTERNAL"] });
      await expect(page.getByRole("heading", { name: copy.common.errorTitle })).toBeVisible();
      await expect(page.getByRole("button", { name: copy.common.tryAgain })).toBeVisible();
      await expect(page.locator("[data-desktop-winners]")).toBeVisible();
      await settle(page);
      await checkScreen(page, testInfo, { name: "desk-winners-error-1440", locale, screen: WIDE });
    });

    test(`desk-winners-offline-1440-${locale}`, async ({ page }, testInfo) => {
      await open(page, locale, { scenarios: ["winners:NETWORK"] });
      await expect(page.getByRole("heading", { name: copy.states.offTitle })).toBeVisible();
      await expect(page.locator("[data-desktop-winners]")).toBeVisible();
      await settle(page);
      await checkScreen(page, testInfo, {
        name: "desk-winners-offline-1440",
        locale,
        screen: WIDE,
      });
    });
  });

  test.describe(`The phone Winners at 768 in ${locale} (F100 AC6)`, () => {
    test.use({ ...desktopAt(TABLET), ...screenUse(locale) });

    test(`desk-winners-768-${locale}`, async ({ page }, testInfo) => {
      await open(page, locale);
      await expect(page.locator("[data-hero]")).toBeVisible();
      await expect(page.locator("[data-desktop-winners]")).toHaveCount(0);
      await expect(page.locator('[data-shell="nav"] > nav')).toBeVisible();
      // The phone page hidden only from 1024 px, its own class in the built page (F99 review S1).
      await expect(page.getByRole("main")).toHaveClass(/(^| )lg:hidden( |$)/);
      // The phone page in the 480 px column, centred.
      const column = await box(page.locator("[data-shell-page]").locator(".."));
      expect(Math.round(column.width)).toBe(480);
      expect(Math.round(column.x)).toBe((TABLET.width - 480) / 2);
      await settle(page);
      await checkScreen(page, testInfo, { name: "desk-winners-768", locale, screen: TABLET });
    });
  });
}

test.describe("Winners on desktop, behaviour at 1440 (F100 AC3, AC4)", () => {
  test.use({ ...desktopAt(WIDE), ...screenUse("en") });
  const copy = MESSAGES.en;

  test("AC3: Show more winners loads the next page by its cursor, then disappears on the last", async ({
    page,
  }) => {
    await open(page, "en", { rows: MANY });
    await landed(page, "en", false, 20);
    const next = page.waitForRequest(
      (request) => request.url().includes("/winners") && request.url().includes("cursor=20"),
    );
    await page.getByRole("button", { name: copy.winners.desk.more }).click();
    await next;
    await expect(page.locator("[data-winner-card]")).toHaveCount(25);
    await expect(page.getByRole("button", { name: copy.winners.desk.more })).toHaveCount(0);
  });

  test("AC4: a card opens its drop's result page", async ({ page }) => {
    await open(page, "en", { rows: BOARD });
    await landed(page, "en", false, 6);
    const first = page.locator("[data-winner-card]").first();
    await expect(first).toHaveAttribute("href", "/drop/result/?code=DR-10000");
    // Hover lifts the card (the board's `dk-lift`), under no reduced motion.
    await page.emulateMedia({ reducedMotion: "no-preference" });
    const before = await box(first);
    await first.hover();
    await expect.poll(async () => Math.round((await box(first)).y)).toBe(Math.round(before.y) - 2);
    await first.click();
    await expect(page).toHaveURL(/\/drop\/result\/\?code=DR-10000$/);
  });
});

test.describe("Winners on desktop: the first paint and no jump (F100 AC5, F98's pattern)", () => {
  test.describe("JS held back at 1440", () => {
    test.use({ ...desktopAt(WIDE), ...screenUse("en"), javaScriptEnabled: false });

    test("the exported HTML: the desktop skeleton and the neutral bar, no BottomNav, no 480 px column", async ({
      page,
    }, testInfo) => {
      await page.goto("/winners/");
      const skeleton = page.locator('[data-desktop-skeleton="winners"]');
      await expect(skeleton).toBeVisible();
      await expect(skeleton.locator("[data-card-skeleton]")).toHaveCount(6);
      await expect(page.locator("[data-bar-skeleton]")).toBeVisible();
      await expect(page.locator('[data-shell="nav"]')).toBeHidden();
      const shell = await page.locator("[data-shell-page]").evaluate((el) => {
        const column = el.parentElement!.getBoundingClientRect();
        const narrow = [...document.querySelectorAll("body *")].filter((node) => {
          if (node.closest("[data-desktop-skeleton]")) return false;
          const rect = node.getBoundingClientRect();
          return (
            rect.height > 0 && (Math.round(rect.width) === 480 || Math.round(rect.width) === 448)
          );
        }).length;
        return { width: Math.round(column.width), narrow };
      });
      expect(shell).toEqual({ width: 1440, narrow: 0 });
      const wrap = await box(skeleton.locator("main"));
      expect(Math.round(wrap.width)).toBe(1200);
      expect(Math.round(wrap.x)).toBe(120);
      await testInfo.attach("desk-winners-nojs-1440-en.png", {
        body: await page.screenshot(),
        contentType: "image/png",
      });
    });
  });

  for (const screen of [WIDE, WIDTHS[2]!]) {
    test.describe(`at ${screen.width}`, () => {
      test.use({ ...desktopAt(screen), ...screenUse("en") });

      test(`the header and the first card stay when the cards land (${screen.width})`, async ({
        page,
      }) => {
        await presetLocale(page, "en");
        const held = await holdRequests(page, "/winners");
        await page.goto("/winners/");
        await held.held();
        const skeleton = page.locator("[data-desktop-winners] [data-card-skeleton]").first();
        await expect(skeleton).toBeVisible();
        const title = page.locator("[data-desktop-winners] h1");
        const [titleBefore, cardBefore] = [await box(title), await box(skeleton)];
        await held.release();
        const card = page.locator("[data-winner-card]").first();
        await expect(card).toBeVisible();
        const [titleAfter, cardAfter] = [await box(title), await box(card)];
        for (const [before, after] of [
          [titleBefore, titleAfter],
          [cardBefore, cardAfter],
        ] as const) {
          expect(Math.abs(after.x - before.x)).toBeLessThanOrEqual(1);
          expect(Math.abs(after.y - before.y)).toBeLessThanOrEqual(1);
          expect(Math.abs(after.width - before.width)).toBeLessThanOrEqual(1);
        }
      });
    });
  }
});
