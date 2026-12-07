import type { Locator, Page } from "@playwright/test";
import { bridgeIs } from "./auth";
import { SCREEN, checkScreen } from "./check-screen";
import { expect, screenUse, test } from "./fixtures";
import { LOCALES, MESSAGES, presetLocale, type Locale } from "./routes";
import { reachWinnersState } from "./winners";

// F24b: the V2 shell on the four tab routes, in a real browser (the BottomNav checks F20f would have moved; the
// owner, 26 Nov 2026). One AppHeader and one BottomNav, the tab's own link `aria-current`, the nav's four slots fixed
// (the same boxes on every tab); no chrome on any other route. F88: the nav is board D, the Flat bar (the owner, 6 Dec
// 2026): full width and flush with the bottom, the current tab indigo at 700 under a 34 × 3 px mint line, the others
// muted-strong at 600, and a red dot on Drops while the live list the app holds has a live drop (blinking in en, still
// in am: am runs with reduced motion). Each tab ends in checkScreen() with its screenshot, en and am.

const TABS = [
  // `live`: the page reads the live list (Home, Drops and Me do), so the dot shows; Winners doesn't read it.
  { path: "/", tab: "home", label: "navHome", live: true },
  { path: "/drops/", tab: "drops", label: "navDrops", live: true },
  { path: "/winners/", tab: "winners", label: "navWinners", live: false },
  { path: "/me/", tab: "me", label: "navMe", live: true },
] as const;

/** The bar: 64 px of tabs and the 12 px under them (no safe area in the test browser). */
const BAR_HEIGHT = 76;

/** Home has loaded: the AppHeader's WalletChip with its amount, and every photo near the screen painted. */
async function homeSettled(page: Page, locale: Locale) {
  await expect(
    page.getByRole("link", { name: new RegExp(`^${MESSAGES[locale].common.nav.wallet} ETB`) }),
  ).toBeVisible();
  await page.waitForFunction(() =>
    [...document.images]
      .filter((image) => image.getBoundingClientRect().top < window.innerHeight * 2)
      .every((image) => image.complete),
  );
}

/** The first painted background under a point, walking up from the element there (the body's if nothing paints). */
function backdropAt(page: Page, x: number, y: number) {
  return page.evaluate(
    ([px, py]) => {
      for (let el = document.elementFromPoint(px!, py!); el; el = el.parentElement) {
        const colour = getComputedStyle(el).backgroundColor;
        if (colour !== "rgba(0, 0, 0, 0)") return colour;
      }
      return getComputedStyle(document.body).backgroundColor;
    },
    [x, y],
  );
}

/** What `getComputedStyle` gives for no background. */
const TRANSPARENT = "rgba(0, 0, 0, 0)";

/** A token's colour as the browser paints it (a probe with the utility), so the checks don't copy the hex. */
function paint(page: Page, className: string, property: "color" | "backgroundColor") {
  return page.evaluate(
    ([name, prop]) => {
      const probe = document.createElement("div");
      probe.className = name;
      document.body.append(probe);
      const colour = getComputedStyle(probe)[prop];
      probe.remove();
      return colour;
    },
    [className, property] as const,
  );
}

const mainNav = (page: Page, locale: Locale) =>
  page.getByRole("navigation", { name: MESSAGES[locale].common.navLabel });
const tabLink = (nav: Locator, name: string) => nav.getByRole("link", { name, exact: true });
const liveDot = (nav: Locator) => nav.locator("[data-live-dot]");

/** The nav's four links' boxes, left to right. */
async function slots(page: Page, locale: Locale) {
  const links = mainNav(page, locale).getByRole("link");
  await expect(links).toHaveCount(4);
  return Promise.all([0, 1, 2, 3].map(async (i) => (await links.nth(i).boundingBox())!));
}

/** Board D as drawn, with `current` the current tab's link. */
async function expectFlatBar(page: Page, locale: Locale, current: Locator) {
  const nav = mainNav(page, locale);
  await expect(current).toHaveAttribute("aria-current", "page");
  await expect(nav.locator('[aria-current="page"]')).toHaveCount(1);
  // Full width and flush with the bottom of the screen, fully on it.
  await expect(nav).toBeInViewport({ ratio: 1 });
  const bar = (await nav.boundingBox())!;
  expect(bar).toEqual({
    x: 0,
    y: SCREEN.height - BAR_HEIGHT,
    width: SCREEN.width,
    height: BAR_HEIGHT,
  });
  // White to the screen's last pixel: the bar, with no strip of the page under it.
  expect(await backdropAt(page, 4, SCREEN.height - 1)).toBe(
    await paint(page, "bg-white", "backgroundColor"),
  );
  // Each tab the bar's full 64 px, from its top.
  const tab = (await current.boundingBox())!;
  expect([tab.y, tab.height]).toEqual([bar.y, 64]);
  // The 34 × 3 px mint line at the current tab's top, centred on it.
  const indicator = current.locator("[data-indicator]");
  const line = (await indicator.boundingBox())!;
  expect([line.width, line.height, line.y]).toEqual([34, 3, tab.y]);
  expect(Math.abs(line.x + line.width / 2 - (tab.x + tab.width / 2))).toBeLessThan(1);
  // The probes are real colours, and indigo isn't muted-strong (review Q3: a utility that isn't generated would paint
  // the element and its probe alike).
  const mint = await paint(page, "bg-mint", "backgroundColor");
  const indigo = await paint(page, "text-indigo", "color");
  const muted = await paint(page, "text-muted-strong", "color");
  expect(mint).not.toBe(TRANSPARENT);
  expect(indigo).not.toBe(muted);
  await expect(indicator).toHaveCSS("background-color", mint);
  // Current: indigo at 700 (plan D3: design-spec §2.3); the others muted-strong at 600 (plan D1: the board's grey is under 4.5:1). Labels: English
  // 12 px, Amharic 13 px (plan D2; checkScreen() checks Amharic's line-height).
  await expect(current).toHaveCSS("color", indigo);
  await expect(current).toHaveCSS("font-weight", "700");
  const size = locale === "am" ? "13px" : "12px";
  await expect(current).toHaveCSS("font-size", size);
  const others = nav.locator("a:not([aria-current])");
  await expect(others).toHaveCount(3);
  for (const other of await others.all()) {
    await expect(other).toHaveCSS("color", muted);
    await expect(other).toHaveCSS("font-weight", "600");
    await expect(other).toHaveCSS("font-size", size);
    await expect(other.locator("[data-indicator]")).toHaveCount(0);
  }
  // Four 22 px icons, level.
  const icons = await nav
    .locator("svg")
    .evaluateAll((all) =>
      all.map((icon) => [Math.round(icon.getBoundingClientRect().top), icon.clientWidth]),
    );
  expect(icons).toHaveLength(4);
  expect(new Set(icons.map(([top]) => top)).size).toBe(1);
  expect(icons.map(([, width]) => width)).toEqual([22, 22, 22, 22]);
}

for (const locale of LOCALES) {
  const copy = MESSAGES[locale].common;
  test.describe(`the shell in ${locale}`, () => {
    test.use(screenUse(locale));

    for (const { path, tab, label, live } of TABS) {
      test(`shell-${tab}-${locale}: one AppHeader, one BottomNav (the Flat bar), ${tab} current${live ? ", the live dot" : ", no live dot"}`, async ({
        page,
      }, testInfo) => {
        await presetLocale(page, locale);
        await page.goto(path);
        // Drops draws its own header in the page (F92 plan D1: the shell draws none there), so not a banner landmark.
        const banner = tab === "drops" ? page.locator("header") : page.getByRole("banner");
        await expect(banner).toHaveCount(1);
        const nav = mainNav(page, locale);
        await expect(nav).toHaveCount(1);
        await expectFlatBar(page, locale, tabLink(nav, copy[label]));
        // Signed in (the mock user): the bell and the wallet chip are in the header, on top.
        await expect(
          banner.getByRole("link", { name: new RegExp(`^${copy.nav.wallet} ETB`) }),
        ).toBeVisible();
        await expect(banner.locator('a[href="/me/notifications/"]')).toHaveAccessibleName(/\S/);
        expect((await banner.boundingBox())!.y).toBe(0);
        if (live) await expect(liveDot(nav)).toBeVisible();
        await checkScreen(page, testInfo, { name: `shell-${tab}`, locale });
        // Winners, settled and checked, never read the live list: no dot.
        if (!live) await expect(liveDot(nav)).toHaveCount(0);
      });
    }

    test(`shell-home-guest-${locale}: a guest's Home has the same bar, Home current, the live dot`, async ({
      page,
    }, testInfo) => {
      await presetLocale(page, locale);
      await bridgeIs(page, "outside");
      await page.goto("/");
      await expect(
        page.getByRole("link", { name: MESSAGES[locale].home.signIn, exact: true }),
      ).toBeVisible();
      const nav = mainNav(page, locale);
      await expectFlatBar(page, locale, tabLink(nav, copy.navHome));
      await expect(liveDot(nav)).toBeVisible();
      await checkScreen(page, testInfo, { name: "shell-home-guest", locale });
    });

    test(`the live dot (${locale}): none on a cold Winners; once Home has read the live list, on Drops' icon, ${locale === "am" ? "still (reduced motion)" : "blinking"}, and still there back on Winners`, async ({
      page,
    }) => {
      await reachWinnersState(page, locale, "list");
      const nav = mainNav(page, locale);
      await expect(liveDot(nav)).toHaveCount(0);
      await tabLink(nav, copy.navHome).click();
      await expect(page).toHaveURL(/\/$/);
      const dot = liveDot(nav);
      await expect(dot).toBeVisible();
      await expect(dot).toHaveAttribute("aria-hidden", "true");
      // 8 px, red with a 2 px white ring, at the drop icon's top right (3 px out, 2 px up).
      const glyph = (await tabLink(nav, copy.navDrops).locator("svg").boundingBox())!;
      const box = (await dot.boundingBox())!;
      expect([box.width, box.height]).toEqual([8, 8]);
      expect(box.x + box.width).toBeCloseTo(glyph.x + glyph.width + 3, 0);
      expect(box.y).toBeCloseTo(glyph.y - 2, 0);
      const red = await paint(page, "bg-red", "backgroundColor");
      expect(red).not.toBe(TRANSPARENT);
      await expect(dot).toHaveCSS("background-color", red);
      await expect(dot).toHaveCSS("box-shadow", /rgb\(255, 255, 255\) 0px 0px 0px 2px/);
      await expect(dot).toHaveCSS("animation-name", locale === "am" ? "none" : "live-blink");
      await expect(dot).toHaveCSS("animation-duration", locale === "am" ? "0s" : "1.2s");
      // Drops' name is still its label: the dot says nothing to a screen reader.
      await expect(tabLink(nav, copy.navDrops)).toHaveAccessibleName(copy.navDrops);
      await tabLink(nav, copy.navWinners).click();
      await expect(page).toHaveURL(/\/winners\/$/);
      await expect(liveDot(nav)).toBeVisible();
    });

    test(`the nav's four slots are the same boxes on every tab (${locale})`, async ({ page }) => {
      await presetLocale(page, locale);
      const seen: Awaited<ReturnType<typeof slots>>[] = [];
      for (const { path } of TABS) {
        await page.goto(path);
        seen.push(await slots(page, locale));
      }
      for (const boxes of seen.slice(1)) expect(boxes).toEqual(seen[0]);
      // Four equal slots side by side, each the bar's 64 px tall.
      const [first] = seen;
      for (const box of first!) {
        expect(Math.round(box.width)).toBe(Math.round(first![0]!.width));
        expect(box.height).toBe(64);
        expect(box.width).toBeGreaterThanOrEqual(48);
      }
    });

    test(`Home's last row clears the bar, scrolled to the bottom (${locale})`, async ({ page }) => {
      // A 640 px phone: Home's content runs past the screen (at 800 it fits, and nothing would reach the nav).
      await page.setViewportSize({ width: SCREEN.width, height: 640 });
      await presetLocale(page, locale);
      await page.goto("/");
      await homeSettled(page, locale);
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
      const last = (await page.locator("main > *").last().boundingBox())!;
      const nav = (await mainNav(page, locale).boundingBox())!;
      expect(last.y + last.height).toBeLessThanOrEqual(nav.y);
    });

    test(`shell-winners-end-${locale}: a long list (25 winners) scrolled to its end, its last row clear of the bar`, async ({
      page,
    }, testInfo) => {
      await reachWinnersState(page, locale, "more");
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
      // Show more, then the fairness card: the lowest thing the page draws ends at least 12 px over the bar.
      await expect(
        page.getByRole("button", { name: MESSAGES[locale].fairness.showMore }),
      ).toBeInViewport();
      const lowest = await page
        // The shell's page box (Winners draws no <main>).
        .locator("[data-shell-page]")
        .evaluate((box) =>
          Math.max(
            ...[...box.querySelectorAll("*")].map((el) => el.getBoundingClientRect().bottom),
          ),
        );
      const nav = (await mainNav(page, locale).boundingBox())!;
      expect(lowest).toBeLessThanOrEqual(nav.y - 12);
      await checkScreen(page, testInfo, { name: "shell-winners-end", locale });
    });

    test(`a drop's page has neither the AppHeader nor the BottomNav (${locale})`, async ({
      page,
    }) => {
      await presetLocale(page, locale);
      await page.goto("/drop/?code=DR-ZZZZZ");
      await expect(page.getByRole("heading", { level: 1 })).toBeAttached();
      await expect(page.getByRole("banner")).toHaveCount(0);
      await expect(page.getByRole("navigation", { name: copy.navLabel })).toHaveCount(0);
    });
  });
}
