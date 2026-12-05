import type { Locator, Page } from "@playwright/test";
import type {} from "../packages/api/src/mocks/browser";
import { bridgeIs } from "./auth";
import { checkScreen } from "./check-screen";
import { expect, screenUse, test } from "./fixtures";
import { LOCALES, MESSAGES, presetLocale, type Locale } from "./routes";
import { holdRequests } from "./welcome";

// F78 AC3 and AC5: the guest Home's hero slides at 360 × 800 in en and am. Each slide is shown with its dot (a mouse
// over the hero keeps it paused while the screen is checked); "nolive" and "one" come from the mock's db without its
// live drops (and its winners). AC3: Sign up free sits at the same y on every slide, in both languages.

type Data = { noLive?: boolean; noWinners?: boolean };

/** Opens `/` signed out in `locale` with the mock's data trimmed as asked, until the hero is there. */
async function openHero(
  page: Page,
  locale: Locale,
  { noLive = false, noWinners = false }: Data = {},
) {
  await presetLocale(page, locale);
  await bridgeIs(page, "outside");
  const held = await holdRequests(page, "");
  await page.goto("/");
  await held.held();
  await page.waitForFunction(() => window.__dropMocks?.ready === true);
  await page.evaluate(
    ({ noLive, noWinners }) => {
      const db = window.__dropMocks!.db;
      if (noWinners) for (const id of Object.keys(db.results)) delete db.results[id];
      if (noLive) {
        for (const [id, drop] of Object.entries(db.drops)) {
          if (drop.status === "LIVE" || drop.status === "PAUSED") delete db.drops[id];
        }
      }
    },
    { noLive, noWinners },
  );
  await held.release();
  const hero = page.getByRole("region", { name: MESSAGES[locale].home.hero.carL });
  await expect(hero).toBeVisible();
  // The pictures near the screen painted.
  await page.waitForFunction(() =>
    [...document.images]
      .filter((image) => image.getBoundingClientRect().top < window.innerHeight * 2)
      .every((image) => image.complete),
  );
  return hero;
}

const slidesOf = (hero: Locator) => hero.locator("[data-hero-track] > [data-slide]");

/** Slide `index` (0-based) by its dot, the mouse left over the hero so it stays; once the move has ended. */
async function show(hero: Locator, index: number) {
  await hero.getByRole("button").nth(index).click();
  const slides = slidesOf(hero);
  await expect(slides.nth(index)).not.toHaveAttribute("aria-hidden", "true");
  // At rest: every other real slide undrawn (the move's 0.96 s over).
  await expect
    .poll(async () =>
      slides.evaluateAll(
        (all, shown) =>
          all.every(
            (slide, i) => i === shown || (slide as HTMLElement).style.visibility === "hidden",
          ),
        index,
      ),
    )
    .toBe(true);
}

const KINDS = ["mix", "winner", "poster", "live"] as const;

for (const locale of LOCALES) {
  test.describe(`V3 guest Home's hero in ${locale} (F78)`, () => {
    test.use(screenUse(locale));

    test(`AC3: Sign up free never moves (${locale})`, async ({ page }) => {
      const hero = await openHero(page, locale);
      const slides = slidesOf(hero);
      // English runs with motion on (the loop's copy drawn after the last slide), Amharic with reduced motion (screenUse).
      await expect(slides).toHaveCount(KINDS.length + (locale === "en" ? 1 : 0));
      const cta = page.getByRole("link", { name: MESSAGES[locale].home.cta }).first();
      const ys: number[] = [];
      for (const [index, kind] of KINDS.entries()) {
        await show(hero, index);
        await expect(slides.nth(index)).toHaveAttribute("data-slide", kind);
        ys.push((await cta.boundingBox())!.y);
      }
      expect(new Set(ys).size, `y on each slide: ${ys.join(", ")}`).toBe(1);
      // Every slide the same height: the tallest's.
      const heights = await slides.evaluateAll((all) =>
        all.map((slide) => slide.getBoundingClientRect().height),
      );
      expect(new Set(heights).size).toBe(1);
    });

    for (const [index, kind] of KINDS.entries()) {
      test(`home-hero-${kind}-${locale}`, async ({ page }, testInfo) => {
        const hero = await openHero(page, locale);
        await show(hero, index);
        await checkScreen(page, testInfo, { name: `home-hero-${kind}`, locale });
      });
    }

    test(`home-hero-nolive-${locale}`, async ({ page }, testInfo) => {
      const hero = await openHero(page, locale, { noLive: true });
      // Nothing live: the winner, then the poster naming the next drop.
      await expect(slidesOf(hero)).toHaveCount(locale === "en" ? 3 : 2);
      await expect(slidesOf(hero).first()).toHaveAttribute("data-slide", "winner");
      await show(hero, 1);
      await checkScreen(page, testInfo, { name: "home-hero-nolive", locale });
    });

    test(`home-hero-one-${locale}`, async ({ page }, testInfo) => {
      const hero = await openHero(page, locale, { noLive: true, noWinners: true });
      // The poster alone: no dots, no copy.
      await expect(slidesOf(hero)).toHaveCount(1);
      await expect(hero.getByRole("button")).toHaveCount(0);
      await checkScreen(page, testInfo, { name: "home-hero-one", locale });
    });
  });
}
