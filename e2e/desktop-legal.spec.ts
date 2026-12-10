import { devices, type Page } from "@playwright/test";
import type {} from "../packages/api/src/mocks/browser";
import { bridgeIs } from "./auth";
import { checkScreen } from "./check-screen";
import { expect, screenUse, test } from "./fixtures";
import { LOCALES, MESSAGES, presetLocale, type Locale } from "./routes";

// F111: Terms and Privacy on desktop (the owner's boards "Desktop · Terms / Privacy", guest and signed in) at 1440 and
// 1024 px in en and am, each ending in checkScreen() at its width (AC1): the side menu (Terms · Privacy · Help & support)
// beside the article under the top bar, the text's title as the H1, the numbered sections in one card, the Telegram
// card; the menu moving between the pages and to Help (AC2); a guest staying on the page under the desktop chrome (the
// session gate's `/legal` exemption, now with the chrome: the lead's ask); the phone page in the 480 px column at 768.

type Screen = { width: number; height: number };
const WIDE: Screen = { width: 1440, height: 900 };
const WIDTHS: Screen[] = [WIDE, { width: 1024, height: 800 }];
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

const DOCS = {
  terms: { path: "/legal/terms/", heading: "DROP Terms of Use", sections: 15 },
  privacy: { path: "/legal/privacy/", heading: "DROP Privacy Notice", sections: 13 },
} as const;
type Doc = keyof typeof DOCS;

/** Opens `doc` in `locale`, as a guest (outside telebirr, no session) or the mock user, until `/config` has answered. */
async function reach(page: Page, locale: Locale, doc: Doc, guest: boolean) {
  const copy = MESSAGES[locale];
  await presetLocale(page, locale);
  if (guest) await bridgeIs(page, "outside");
  await page.goto(DOCS[doc].path);
  await showsPage(page, locale, doc, guest);
  // `/config`'s Telegram chat (the mock's t.me link).
  await expect(page.locator("[data-desktop-legal] [data-telegram]")).toHaveAttribute(
    "href",
    "https://t.me/drop_support_placeholder",
  );
  await expect(page.getByText(copy.home.signIn, { exact: true })).toHaveCount(guest ? 1 : 0);
  await page.evaluate(() => document.fonts.ready);
  await page.mouse.move(2, 2);
}

/** `doc`'s desktop page under the top bar: its menu item current, its title the H1, its sections in the card. */
async function showsPage(page: Page, locale: Locale, doc: Doc, guest: boolean) {
  const copy = MESSAGES[locale].auth;
  const desk = page.locator(`[data-desktop-legal="${doc}"]`);
  await expect(desk).toBeVisible();
  await expect(page.locator("header[data-desktop-bar]")).toBeVisible();
  const menu = desk.getByRole("navigation", { name: copy.legalPage.title });
  await expect(menu.locator('[aria-current="page"]')).toHaveText(copy[doc]);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(DOCS[doc].heading);
  await expect(desk.locator("[data-legal-card] h2")).toHaveCount(DOCS[doc].sections);
  await expect(desk.getByRole("note").first()).toHaveText(/^DRAFT for legal review/);
  // The phone page's bar isn't drawn.
  await expect(page.getByRole("heading", { name: copy.legalPage.title })).toHaveCount(0);
  if (guest)
    await expect(page.locator("header[data-desktop-bar]")).toContainText(
      MESSAGES[locale].home.signIn,
    );
}

const box = async (page: Page, selector: string) => (await page.locator(selector).boundingBox())!;

for (const locale of LOCALES) {
  for (const screen of WIDTHS) {
    test.describe(`Terms and Privacy on desktop at ${screen.width} in ${locale} (F111 AC1)`, () => {
      test.use({ ...desktopAt(screen), ...screenUse(locale) });

      for (const doc of Object.keys(DOCS) as Doc[]) {
        for (const state of ["signed", "guest"] as const) {
          test(`desk-legal-${doc}-${state}-${screen.width}-${locale}`, async ({
            page,
          }, testInfo) => {
            await reach(page, locale, doc, state === "guest");
            // The content box: 1,200 px from 1280, 48 px each side below; the 260 px menu, 48 px, the article (≤ 820).
            const wrap = await box(page, `[data-desktop-legal="${doc}"] > div`);
            expect(Math.round(wrap.width)).toBe(screen.width >= 1280 ? 1200 : screen.width - 96);
            expect(Math.round(wrap.x)).toBe(Math.round((screen.width - wrap.width) / 2));
            const menu = await box(page, "[data-legal-menu]");
            expect(Math.round(menu.width)).toBe(260);
            const article = await box(page, `[data-desktop-legal="${doc}"] article`);
            expect(Math.round(article.x)).toBe(Math.round(menu.x + 260 + 48));
            expect(article.width).toBeLessThanOrEqual(820);
            // Under the top bar; the footer 72 px after the Telegram card (the board's margin).
            const bar = await box(page, "header[data-desktop-bar]");
            expect(menu.y).toBeGreaterThanOrEqual(bar.y + bar.height);
            const telegram = await box(page, "[data-desktop-legal] [data-telegram]");
            const footer = await box(page, "[data-desktop-footer]");
            expect(Math.round(footer.y - (telegram.y + telegram.height))).toBe(72);
            // Nothing wider than the window (the fee table, long Amharic words at 1024 included).
            expect(
              await page.evaluate(() => document.documentElement.scrollWidth),
            ).toBeLessThanOrEqual(screen.width);
            await checkScreen(page, testInfo, {
              name: `desk-legal-${doc}-${state}-${screen.width}`,
              locale,
              screen,
              fullPage: true,
            });
          });
        }
      }
    });
  }
}

test.describe("Terms and Privacy on desktop, behaviour, at 1440 in en", () => {
  test.use({ ...desktopAt(WIDE), ...screenUse("en") });
  const copy = MESSAGES.en.auth;

  test("the side menu moves between the pages and to Help & support (F111 AC2), the menu sticky", async ({
    page,
  }) => {
    await reach(page, "en", "terms", false);
    const menu = page.locator("[data-legal-menu]");
    await menu.getByRole("link", { name: copy.privacy, exact: true }).click();
    await expect(page).toHaveURL(/\/legal\/privacy\/?$/);
    await showsPage(page, "en", "privacy", false);
    // Sticky under the top bar while the long text scrolls.
    await page.mouse.wheel(0, 3000);
    await expect.poll(async () => Math.round((await box(page, "[data-legal-menu]")).y)).toBe(100);
    await menu.getByRole("link", { name: copy.terms, exact: true }).click();
    await expect(page).toHaveURL(/\/legal\/terms\/?$/);
    await showsPage(page, "en", "terms", false);
    await menu.getByRole("link", { name: copy.legalPage.help }).click();
    await expect(page).toHaveURL(/\/help\/?$/);
    await expect(page.locator('[data-desktop-info="help"]')).toBeVisible();
  });

  test("the menu keeps the text's language from /config's link (?lang)", async ({ page }) => {
    await presetLocale(page, "en");
    await page.goto("/legal/terms/?lang=en");
    await showsPage(page, "en", "terms", false);
    await expect(
      page.locator("[data-legal-menu]").getByRole("link", { name: copy.privacy, exact: true }),
    ).toHaveAttribute("href", "/legal/privacy/?lang=en");
  });

  test("a guest stays on the page, under the desktop chrome (the session gate's /legal exemption)", async ({
    page,
  }) => {
    await reach(page, "en", "privacy", true);
    // "Stays" is a claim over time: a redirect would land just after the session settles.
    await page.waitForTimeout(1_000);
    await expect(page).toHaveURL(/\/legal\/privacy\/?$/);
    await showsPage(page, "en", "privacy", true);
  });
});

test.describe("Terms at 768: the phone page in the 480 px column", () => {
  test.use({ ...desktopAt(TABLET), ...screenUse("en") });

  test("the bar and the switch, no desktop page", async ({ page }) => {
    await presetLocale(page, "en");
    await page.goto(DOCS.terms.path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      MESSAGES.en.auth.legalPage.title,
    );
    await expect(
      page.getByRole("navigation", { name: MESSAGES.en.auth.legalPage.title }),
    ).toBeVisible();
    await expect(page.locator("[data-desktop-legal]")).toHaveCount(0);
    expect(Math.round((await box(page, "main")).width)).toBeLessThanOrEqual(480);
  });
});
