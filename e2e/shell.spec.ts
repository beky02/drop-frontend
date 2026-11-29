import type { Page } from "@playwright/test";
import { SCREEN, checkScreen } from "./check-screen";
import { expect, screenUse, test } from "./fixtures";
import { LOCALES, MESSAGES, presetLocale } from "./routes";

// F24b: the V2 shell on the four tab routes, in a real browser (the BottomNav checks F20f would have moved; the
// owner, 26 Nov 2026). One AppHeader and one BottomNav, the tab's own link `aria-current`, the nav's four slots fixed
// (the same boxes on every tab) and fully on screen at 360 × 800; no chrome on any other route. Each tab ends in
// checkScreen() with its screenshot, en and am.

const TABS = [
  { path: "/", tab: "home", label: "navHome" },
  { path: "/drops/", tab: "drops", label: "navDrops" },
  { path: "/winners/", tab: "winners", label: "navWinners" },
  { path: "/me/", tab: "me", label: "navMe" },
] as const;

/** Home has loaded: the AppHeader's WalletChip with its amount, and every photo near the screen painted. */
async function homeSettled(page: Page, locale: (typeof LOCALES)[number]) {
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

/** The `--c-paper` token as the browser paints it (a `bg-paper` probe), so the check doesn't copy the hex. */
function paper(page: Page) {
  return page.evaluate(() => {
    const probe = document.createElement("div");
    probe.className = "bg-paper";
    document.body.append(probe);
    const colour = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return colour;
  });
}

/** The nav's four links' boxes, left to right. */
async function slots(page: Page, navLabel: string) {
  const nav = page.getByRole("navigation", { name: navLabel });
  const links = nav.getByRole("link");
  await expect(links).toHaveCount(4);
  return Promise.all([0, 1, 2, 3].map(async (i) => (await links.nth(i).boundingBox())!));
}

for (const locale of LOCALES) {
  const copy = MESSAGES[locale].common;
  test.describe(`the shell in ${locale}`, () => {
    test.use(screenUse(locale));

    for (const { path, tab, label } of TABS) {
      test(`shell-${tab}-${locale}: one AppHeader, one BottomNav, ${tab} current`, async ({
        page,
      }, testInfo) => {
        await presetLocale(page, locale);
        await page.goto(path);
        const banner = page.getByRole("banner");
        await expect(banner).toHaveCount(1);
        const nav = page.getByRole("navigation", { name: copy.navLabel });
        await expect(nav).toHaveCount(1);
        await expect(nav.getByRole("link", { name: copy[label], exact: true })).toHaveAttribute(
          "aria-current",
          "page",
        );
        await expect(nav.locator('[aria-current="page"]')).toHaveCount(1);
        // The mint dot clear of the icon (design-match D2), and the four icons level.
        const current = nav.getByRole("link", { name: copy[label], exact: true });
        const dot = (await current.locator("[data-indicator]").boundingBox())!;
        const glyph = (await current.locator("svg").boundingBox())!;
        expect(dot.y + dot.height).toBeLessThanOrEqual(glyph.y);
        const tops = await nav
          .locator("svg")
          .evaluateAll((icons) =>
            icons.map((icon) => Math.round(icon.getBoundingClientRect().top)),
          );
        expect(new Set(tops).size).toBe(1);
        // Signed in (the mock user): the bell and the wallet chip are in the header.
        await expect(
          banner.getByRole("link", { name: new RegExp(`^${copy.nav.wallet} ETB`) }),
        ).toBeVisible();
        await expect(banner.locator('a[href="/me/notifications/"]')).toHaveAccessibleName(/\S/);
        // The paper page (05 §1) to the bottom of the screen, around the floating nav too.
        expect(await backdropAt(page, 4, SCREEN.height - 4)).toBe(await paper(page));
        // The header on top, the nav fully on screen at the bottom.
        expect((await banner.boundingBox())!.y).toBe(0);
        await expect(nav).toBeInViewport({ ratio: 1 });
        const box = (await nav.boundingBox())!;
        expect(box.y + box.height).toBeLessThanOrEqual(SCREEN.height);
        await checkScreen(page, testInfo, { name: `shell-${tab}`, locale });
      });
    }

    test(`the nav's four slots are the same boxes on every tab (${locale})`, async ({ page }) => {
      await presetLocale(page, locale);
      const seen: Awaited<ReturnType<typeof slots>>[] = [];
      for (const { path } of TABS) {
        await page.goto(path);
        seen.push(await slots(page, copy.navLabel));
      }
      for (const boxes of seen.slice(1)) expect(boxes).toEqual(seen[0]);
      // Four equal slots side by side, each at least 48 px.
      const [first] = seen;
      for (const box of first!) {
        expect(Math.round(box.width)).toBe(Math.round(first![0]!.width));
        expect(box.height).toBeGreaterThanOrEqual(48);
        expect(box.width).toBeGreaterThanOrEqual(48);
      }
    });

    test(`Home's last row clears the floating nav, scrolled to the bottom (${locale})`, async ({
      page,
    }) => {
      // A 640 px phone: Home's content runs past the screen (at 800 it fits, and nothing would reach the nav).
      await page.setViewportSize({ width: SCREEN.width, height: 640 });
      await presetLocale(page, locale);
      await page.goto("/");
      await homeSettled(page, locale);
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
      const last = (await page.locator("main > *").last().boundingBox())!;
      const nav = (await page.getByRole("navigation", { name: copy.navLabel }).boundingBox())!;
      expect(last.y + last.height).toBeLessThanOrEqual(nav.y);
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
