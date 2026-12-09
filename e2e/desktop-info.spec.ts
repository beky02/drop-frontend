import { devices, type Page } from "@playwright/test";
import type {} from "../packages/api/src/mocks/browser";
import { bridgeIs } from "./auth";
import { checkScreen } from "./check-screen";
import { expect, screenUse, test } from "./fixtures";
import { LOCALES, MESSAGES, presetLocale, type Locale } from "./routes";
import { holdRequests } from "./welcome";

// F99: the three help pages on desktop (the owner's boards "Desktop · How it works", "Desktop · Fairness" and
// "Desktop · Help & support", guest and signed in) at 1440, 1280 and 1024 px in en and am, each ending in checkScreen()
// at its width (AC1): the side menu beside the article under the top bar; How it works' loading state; the menu sticky on
// scroll and moving between the pages (AC4); the FAQ by keyboard (AC4); hover and the pointer (plan D8); the phone pages
// in the 480 px column at 768 (AC6). F101: How it works and Fairness are the owner's new mix (the article up to 880 px;
// Fairness's 3 latest results, each with its bid log, F101 AC4). The mock build's data: phase 1 (top-up and safer play
// off: no Limits rule), the t.me support link, the results page's rows.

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

const PAGES = {
  how: "/how-it-works/",
  fair: "/fairness/",
  help: "/help/",
} as const;
type Info = keyof typeof PAGES;
const INFOS = Object.keys(PAGES) as Info[];

/** Opens `info` in `locale`, as a guest (outside telebirr, no session) or the mock user, and waits for its data. */
async function reach(page: Page, locale: Locale, info: Info, guest: boolean) {
  const copy = MESSAGES[locale];
  await presetLocale(page, locale);
  if (guest) await bridgeIs(page, "outside");
  await page.goto(PAGES[info]);
  await expect(page.locator(`[data-desktop-info="${info}"]`)).toBeVisible();
  const bar = page.locator("header[data-desktop-bar]");
  await expect(bar).toBeVisible();
  // The guest bar's Sign in; the signed-in bar has none.
  await expect(bar.getByText(copy.home.signIn, { exact: true })).toHaveCount(guest ? 1 : 0);
  if (info === "how") {
    await expect(page.locator("[data-chart] [data-bar]")).toHaveCount(11);
  } else if (info === "fair") {
    await expect(page.locator("[data-recent-row]")).toHaveCount(3);
    await expect(page.locator("[data-rule]")).toHaveCount(2);
  } else {
    await expect(page.locator("[data-faq] li")).toHaveCount(7);
    await expect(page.locator("[data-telegram]")).toBeVisible();
  }
  await expect(page.locator("[data-info-loading], [aria-busy=true]")).toHaveCount(0);
  await page.evaluate(() => document.fonts.ready);
  await page.mouse.move(2, 2);
}

const box = async (page: Page, selector: string) => (await page.locator(selector).boundingBox())!;

for (const locale of LOCALES) {
  const copy = MESSAGES[locale];

  for (const screen of WIDTHS) {
    test.describe(`The help pages on desktop at ${screen.width} in ${locale} (F99 AC1)`, () => {
      test.use({ ...desktopAt(screen), ...screenUse(locale) });

      for (const info of INFOS) {
        for (const state of ["signed", "guest"] as const) {
          test(`desk-${info}-${state}-${screen.width}-${locale}`, async ({ page }, testInfo) => {
            await reach(page, locale, info, state === "guest");
            // The content box: 1,200 px from 1280, 48 px each side below; the 280 px menu, 48 px, the article (≤ 880).
            const wrap = await box(page, `[data-desktop-info="${info}"] > div`);
            expect(Math.round(wrap.width)).toBe(screen.width >= 1280 ? 1200 : screen.width - 96);
            expect(Math.round(wrap.x)).toBe(Math.round((screen.width - wrap.width) / 2));
            const menu = await box(page, "[data-info-menu]");
            expect(Math.round(menu.width)).toBe(280);
            const article = await box(page, `[data-desktop-info="${info}"] article`);
            expect(Math.round(article.x)).toBe(Math.round(menu.x + 280 + 48));
            expect(article.width).toBeLessThanOrEqual(880);
            // Under the top bar; the footer 72 px after the article's last block (the board's margin; review D2).
            const bar = await box(page, "header[data-desktop-bar]");
            expect(menu.y).toBeGreaterThanOrEqual(bar.y + bar.height);
            // (A page shorter than the window keeps its footer at the bottom, the shell's way: more room there.)
            const footer = await box(page, "[data-desktop-footer]");
            const gap = Math.round(footer.y - (article.y + article.height));
            const short =
              (await page.evaluate(() => document.documentElement.scrollHeight)) <= screen.height;
            if (short) expect(gap).toBeGreaterThanOrEqual(72);
            else expect(gap).toBe(72);
            // Nothing wider than the window (long Amharic words at 1024 included).
            expect(
              await page.evaluate(() => document.documentElement.scrollWidth),
            ).toBeLessThanOrEqual(screen.width);
            await checkScreen(page, testInfo, {
              name: `desk-${info}-${state}-${screen.width}`,
              locale,
              screen,
              fullPage: true,
            });
          });
        }
      }
    });
  }

  test.describe(`The help pages on desktop, states and behaviour, at 1440 in ${locale}`, () => {
    test.use({ ...desktopAt(WIDE), ...screenUse(locale) });

    test(`desk-how-loading-1440-${locale}`, async ({ page }, testInfo) => {
      await presetLocale(page, locale);
      const held = await holdRequests(page, "/config");
      await page.goto(PAGES.how);
      await held.held();
      const loading = page.locator("[data-info-loading]");
      await expect(loading).toBeVisible();
      await expect(loading).toHaveAttribute("aria-busy", "true");
      await expect(page.locator("[data-info-menu]")).toBeVisible();
      await page.mouse.move(2, 2);
      await checkScreen(page, testInfo, { name: "desk-how-loading-1440", locale, screen: WIDE });
      await held.release();
      await expect(page.locator("[data-chart] [data-bar]")).toHaveCount(11);
      await expect(loading).toHaveCount(0);
    });

    test(`AC4: the menu stays in view on scroll and moves between the pages (${locale})`, async ({
      page,
    }) => {
      await reach(page, locale, "how", false);
      const menu = page.locator("[data-info-menu]");
      const current = () => menu.locator('[aria-current="page"]');
      await expect(current()).toHaveText(copy.help.desk.menu.how);
      const before = (await menu.boundingBox())!;
      await page.evaluate(() => window.scrollTo(0, 400));
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(400);
      // Sticky 100 px from the top: still on screen, where the page would have scrolled it away.
      const after = (await menu.boundingBox())!;
      expect(Math.round(after.y)).toBe(100);
      expect(after.y).toBeGreaterThan(before.y - 400);
      await menu.getByRole("link", { name: copy.help.desk.menu.fair }).click();
      await expect(page).toHaveURL(/\/fairness\/$/);
      await expect(page.locator('[data-desktop-info="fair"]')).toBeVisible();
      await expect(current()).toHaveText(copy.help.desk.menu.fair);
      await menu.getByRole("link", { name: copy.help.desk.menu.help }).click();
      await expect(page).toHaveURL(/\/help\/$/);
      await expect(page.locator('[data-desktop-info="help"]')).toBeVisible();
      await expect(current()).toHaveText(copy.help.desk.menu.help);
    });

    test(`AC4: the FAQ opens by keyboard, one answer at a time (${locale})`, async ({
      page,
    }, testInfo) => {
      await reach(page, locale, "help", false);
      const questions = page.locator("[data-faq] li h2 button");
      await expect(questions.first()).toHaveAttribute("aria-expanded", "true");
      await questions.nth(1).focus();
      await page.keyboard.press("Enter");
      await expect(questions.nth(1)).toHaveAttribute("aria-expanded", "true");
      await expect(questions.first()).toHaveAttribute("aria-expanded", "false");
      const answer = page.locator(`#${await questions.nth(1).getAttribute("aria-controls")}`);
      await expect(answer).toBeVisible();
      // The focus ring inside the question (the card clips what's outside), and the answer below it, never under it
      // (review D1: the ring ran through the answer's first line).
      expect(await questions.nth(1).evaluate((el) => getComputedStyle(el).outlineOffset)).toBe(
        "-4px",
      );
      const asked = (await questions.nth(1).boundingBox())!;
      expect((await answer.boundingBox())!.y).toBeGreaterThanOrEqual(asked.y + asked.height);
      await page.keyboard.press("Space");
      await expect(questions.nth(1)).toHaveAttribute("aria-expanded", "false");
      await expect(answer).toBeHidden();
      await page.keyboard.press("Space");
      await expect(questions.nth(1)).toHaveAttribute("aria-expanded", "true");
      await page.mouse.move(2, 2);
      await checkScreen(page, testInfo, { name: "desk-help-keyboard-1440", locale, screen: WIDE });
    });

    test(`F101 AC4: each of the 3 latest results opens its bid log (${locale})`, async ({
      page,
    }) => {
      await reach(page, locale, "fair", true);
      const links = page
        .locator("[data-recent-row]")
        .getByRole("link", { name: copy.fairness.open });
      await expect(links).toHaveCount(3);
      for (const href of await links.evaluateAll((all) => all.map((a) => a.getAttribute("href"))))
        expect(href).toMatch(/^\/winner\/\?code=DR-[A-Z0-9-]+$/); // F103: the Winner page
      const href = (await links.first().getAttribute("href"))!;
      await links.first().click();
      await expect(page).toHaveURL(new RegExp(`${href.replace(/[?]/g, "\\?")}$`));
    });

    test(`plan D8: links underline on hover (the bid logs are underlined already: thicker); everything clickable has the pointer (${locale})`, async ({
      page,
    }) => {
      await reach(page, locale, "fair", false);
      const notPointer = await page.evaluate(() =>
        [
          ...document.querySelectorAll<HTMLElement>(
            'main a[href], main button, main [role="button"]',
          ),
        ]
          .filter((el) => el.checkVisibility() && getComputedStyle(el).cursor !== "pointer")
          .map((el) => el.outerHTML.slice(0, 120)),
      );
      expect(notPointer).toEqual([]);
      const underline = (selector: ReturnType<Page["locator"]>) =>
        selector.evaluate((el) => getComputedStyle(el).textDecorationLine);
      const thickness = (selector: ReturnType<Page["locator"]>) =>
        selector.evaluate((el) => getComputedStyle(el).textDecorationThickness);
      const menuLink = page
        .locator("[data-info-menu]")
        .getByRole("link", { name: copy.help.desk.menu.how });
      const log = page.getByRole("link", { name: copy.fairness.open }).first();
      expect(await underline(menuLink)).toBe("none");
      expect(await underline(log)).toBe("underline");
      expect(await thickness(log)).not.toBe("2px");
      await menuLink.hover();
      await expect.poll(() => underline(menuLink)).toBe("underline");
      await log.hover();
      await expect.poll(() => thickness(log)).toBe("2px");
    });
  });

  test.describe(`The help pages at 768 in ${locale}: the phone pages, centred (F99 AC6)`, () => {
    test.use({ ...desktopAt(TABLET), ...screenUse(locale) });

    for (const info of INFOS) {
      test(`desk-${info}-768-${locale}`, async ({ page }, testInfo) => {
        await presetLocale(page, locale);
        await page.goto(PAGES[info]);
        await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
        await expect(page.locator("[data-desktop-info]")).toHaveCount(0);
        await expect(page.locator("header[data-desktop-bar]")).toHaveCount(0);
        // The phone page: the paper background (How it works too since F101's new mix), hidden only from 1024 px; each
        // its own class in the built page (review S1: a missing space ran them together).
        const root = page
          .getByRole("heading", { level: 1 })
          .first()
          .locator("xpath=ancestor::div[contains(@class, 'min-h-dvh')][1]");
        await expect(root).toHaveClass(/(^| )bg-paper( |$)/);
        await expect(root).toHaveClass(/(^| )lg:hidden( |$)/);
        expect(await root.evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe(
          "rgba(0, 0, 0, 0)",
        );
        await page.mouse.move(2, 2);
        await checkScreen(page, testInfo, { name: `desk-${info}-768`, locale, screen: TABLET });
      });
    }
  });
}
