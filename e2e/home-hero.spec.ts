import type { Locator, Page } from "@playwright/test";
import type {} from "../packages/api/src/mocks/browser";
import { bridgeIs } from "./auth";
import { checkScreen } from "./check-screen";
import { expect, screenUse, test } from "./fixtures";
import { LOCALES, MESSAGES, presetLocale, type Locale } from "./routes";
import { holdRequests } from "./welcome";

// F85 AC2 (F78 AC3 and AC5, F83 AC3 kept): the guest Home's four poster slides at 360 × 800 in en and am — poster, live,
// winner, and kit when the mock's db has one. Each slide is reached by the arrow keys on the focused hero (F86: the dots
// only show), a mouse resting on the hero keeping it paused while the screen is checked; "nolive" and "one" come from the
// mock's db without its live drops (and its winners). AC3: Sign up free sits at the same y on every slide, in both
// languages. F86 AC2: the dot row measures as the board draws it.

type Data = { noLive?: boolean; noWinners?: boolean; kits?: number };

/**
 * Business kits (0.13.41, F83) put in the mock's db: copies of the upcoming LG TV drop with a KIT product and items, a
 * day and two days later, each with its own max (`maxSpendSantim`).
 */
function addKits(count: number) {
  const db = window.__dropMocks!.db;
  const template = Object.values(db.drops).find((drop) => drop.status === "SCHEDULED")!;
  const kits = [
    {
      name: "Game zone kit",
      category: "GAMING",
      items: [
        [2, "Smart TV"],
        [2, "PS5"],
        [4, "Controller"],
      ],
    },
    {
      name: "Barber shop kit",
      category: "BARBER",
      items: [
        [2, "Barber chair"],
        [3, "Clipper set"],
        [1, "Mirror wall"],
      ],
    },
  ] as const;
  kits.slice(0, count).forEach((kit, i) => {
    const id = `00000000-0000-4000-8000-0000000c0de${i + 1}`;
    const slug = kit.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const startAt = new Date(Date.parse(template.startAt) + (i + 1) * 86_400_000).toISOString();
    db.drops[id] = {
      ...structuredClone(template),
      id,
      code: `DR-K1T0${i + 1}`,
      startAt,
      registrationClosesAt: startAt,
      registeredCount: i === 0 ? 3410 : 1980,
      product: {
        ...structuredClone(template.product),
        name: kit.name,
        category: kit.category,
        referencePriceSantim: i === 0 ? 23_000_000 : 12_000_000,
        image: `https://cdn.drop.test/products/${slug}.svg`,
        images: [`https://cdn.drop.test/products/${slug}.svg`],
        imageSmall: `https://cdn.drop.test/products/${slug}-small.svg`,
        imageMedium: `https://cdn.drop.test/products/${slug}-medium.svg`,
        kind: "KIT",
        items: kit.items.map(([qty, name]) => ({ qty, name })),
        // The contract's rules for a kit (0.13.45): `imagesSmall` one per entry in `images` (the first is `imageSmall`), a
        // KIT's highlights always empty; and no prize text (description, key facts, business ideas), as detail-mix.spec.ts.
        imagesSmall: [`https://cdn.drop.test/products/${slug}-small.svg`],
        description: null,
        keyFacts: [],
        highlights: [],
        businessIdeas: [],
      },
    };
  });
}

/** Opens `/` signed out in `locale` with the mock's data trimmed as asked, until the hero is there. */
async function openHero(
  page: Page,
  locale: Locale,
  { noLive = false, noWinners = false, kits = 0 }: Data = {},
) {
  await presetLocale(page, locale);
  await bridgeIs(page, "outside");
  const held = await holdRequests(page, "");
  await page.goto("/");
  await held.held();
  await page.waitForFunction(() => window.__dropMocks?.ready === true);
  if (kits > 0) await page.evaluate(addKits, kits);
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

/**
 * Slide `index` (0-based) by the arrow keys on the focused hero, from the slide shown (never across the loop's copy);
 * once the move has ended. The mouse rests on the dot row, clear of the slides' links, so the hero stays paused after
 * focus leaves it (no focus ring in the screen).
 */
async function show(hero: Locator, index: number) {
  const box = (await hero.boundingBox())!;
  await hero.hover({ position: { x: 4, y: box.height - 2 } });
  await hero.focus();
  const slides = slidesOf(hero);
  const from = await slides.evaluateAll((all) =>
    all.findIndex(
      (slide) =>
        slide.getAttribute("data-slide") !== "copy" && slide.getAttribute("aria-hidden") !== "true",
    ),
  );
  for (let step = from; step !== index; step += index > from ? 1 : -1) {
    await hero.press(index > from ? "ArrowRight" : "ArrowLeft");
  }
  await hero.blur();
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

const KINDS = ["poster", "live", "winner"] as const;

/**
 * F86 AC2: the dot row as the board's `v3p-dots` (V3GuestFinal.dc.html): hidden from screen readers, no buttons, 6 × 6
 * dots with the shown one 18 px wide, 6 px apart, 10 px under the slide and 14 px over Sign up free.
 */
async function expectBoardDots(page: Page, hero: Locator, locale: Locale, shown: number) {
  const row = hero.locator("[data-hero-dots]");
  await expect(row).toHaveAttribute("aria-hidden", "true");
  await expect(hero.getByRole("button")).toHaveCount(0);
  // The dots' own width and colour transition over, not only the track's move (review Q1).
  await expect.poll(() => row.evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0);
  // Whole CSS px: the Pixel 5's 2.75 device px per CSS px leaves fractions in the boxes (review Q1).
  const px = (value: number) => Math.round(value);
  const dots = await row
    .locator("span")
    .evaluateAll((all) => all.map((dot) => dot.getBoundingClientRect().toJSON() as DOMRect));
  expect(dots.map((dot) => px(dot.height))).toEqual(dots.map(() => 6));
  expect(dots.map((dot) => px(dot.width))).toEqual(dots.map((_, i) => (i === shown ? 18 : 6)));
  expect(dots.slice(1).map((dot, i) => px(dot.left - dots[i]!.right))).toEqual(
    dots.slice(1).map(() => 6),
  );
  const slide = (await slidesOf(hero).nth(shown).boundingBox())!;
  const cta = (await page
    .getByRole("link", { name: MESSAGES[locale].home.cta })
    .first()
    .boundingBox())!;
  expect(px(dots[0]!.top - (slide.y + slide.height)), "dots under the slide").toBe(10);
  expect(px(cta.y - dots[0]!.bottom), "Sign up free under the dots").toBe(14);
}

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

    test(`F86 AC2: the dot row as the board (${locale})`, async ({ page }) => {
      const hero = await openHero(page, locale, { kits: 1 });
      for (const index of [0, 3]) {
        await show(hero, index);
        await expectBoardDots(page, hero, locale, index);
      }
    });

    for (const [index, kind] of KINDS.entries()) {
      test(`home-hero-${kind}-${locale}`, async ({ page }, testInfo) => {
        const hero = await openHero(page, locale);
        await show(hero, index);
        await checkScreen(page, testInfo, { name: `home-hero-${kind}`, locale });
      });
    }

    test(`home-hero-nolive-${locale}`, async ({ page }, testInfo) => {
      const hero = await openHero(page, locale, { noLive: true, kits: 1 });
      // Nothing live: poster, winner, kit.
      const slides = slidesOf(hero);
      await expect(slides).toHaveCount(locale === "en" ? 4 : 3);
      for (const [index, kind] of ["poster", "winner", "kit"].entries()) {
        await expect(slides.nth(index)).toHaveAttribute("data-slide", kind);
      }
      // Shown on the kit, third of three dots: the live slide is gone (design review D3).
      await show(hero, 2);
      await checkScreen(page, testInfo, { name: "home-hero-nolive", locale });
    });

    test(`home-hero-one-${locale}`, async ({ page }, testInfo) => {
      const hero = await openHero(page, locale, { noLive: true, noWinners: true });
      // The poster alone: no dots, no copy, no tab stop (nothing for the arrows to do).
      await expect(slidesOf(hero)).toHaveCount(1);
      await expect(hero.locator("[data-hero-dots]")).toHaveCount(0);
      await expect(hero).not.toHaveAttribute("tabindex");
      await checkScreen(page, testInfo, { name: "home-hero-one", locale });
    });
  });
}

const KIT_KINDS = ["poster", "live", "winner", "kit"] as const;

// F85 AC2 with a business kit (F83 plan D6): its slide last; the button still never moves.
for (const locale of LOCALES) {
  test.describe(`V3 guest Home's hero with a kit in ${locale} (F85)`, () => {
    test.use(screenUse(locale));

    test(`AC3 with a kit: Sign up free never moves (${locale})`, async ({ page }) => {
      const hero = await openHero(page, locale, { kits: 1 });
      const slides = slidesOf(hero);
      await expect(slides).toHaveCount(KIT_KINDS.length + (locale === "en" ? 1 : 0));
      const cta = page.getByRole("link", { name: MESSAGES[locale].home.cta }).first();
      const ys: number[] = [];
      for (const [index, kind] of KIT_KINDS.entries()) {
        await show(hero, index);
        await expect(slides.nth(index)).toHaveAttribute("data-slide", kind);
        ys.push((await cta.boundingBox())!.y);
      }
      expect(new Set(ys).size, `y on each slide: ${ys.join(", ")}`).toBe(1);
      // Every slide the same height, at least the board's 338 px.
      const heights = await slides.evaluateAll((all) =>
        all.map((slide) => slide.getBoundingClientRect().height),
      );
      expect(new Set(heights).size).toBe(1);
      expect(heights[0]).toBeGreaterThanOrEqual(338);
    });

    test(`home-hero-kit-${locale}`, async ({ page }, testInfo) => {
      const hero = await openHero(page, locale, { kits: 1 });
      await show(hero, 3);
      await expect(slidesOf(hero).nth(3)).toHaveAttribute("data-slide", "kit");
      await checkScreen(page, testInfo, { name: "home-hero-kit", locale });
    });
  });
}
