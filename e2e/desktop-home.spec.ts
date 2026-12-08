import { devices, type Locator, type Page } from "@playwright/test";
import type {} from "../packages/api/src/mocks/browser";
import { bridgeIs } from "./auth";
import { checkScreen } from "./check-screen";
import { expect, screenUse, test } from "./fixtures";
import { addKits } from "./home-kits";
import { LOCALES, MESSAGES, presetLocale, type Locale } from "./routes";
import { holdRequests } from "./welcome";

// F93: the guest Home on desktop (the owner's board "4 · Home on desktop (guest, 1440 px)") at 1440, 1280 and 1024 px,
// and the phone layout in the 480 px column at 768, in en and am, every state ending in checkScreen() at its width. AC3
// (the Sign up block never moves), AC4 (the sticky top bar, its background on scroll, the Drops dot), AC5 (the sign-in
// modal from 1024 px, the sheet below), AC6 (hover and the pointer), AC7 (no clock, no bell, one mint button). The mock
// build's data, with a third upcoming drop and two kits added; the states from the mock's db and scenarios. The hero's
// timing and pauses run on fake timers in desktop-hero.test.tsx, not here.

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

type Data = { noLive?: boolean; kits?: number; scenario?: string };

/**
 * A third upcoming drop in the mock's db (it has one live and one upcoming), so the first row is full as the board
 * draws it: a copy of the upcoming LG TV drop, three hours later, with its own product.
 */
function addUpcoming() {
  const db = window.__dropMocks!.db;
  const template = Object.values(db.drops).find((drop) => drop.status === "SCHEDULED")!;
  const id = "00000000-0000-4000-8000-0000000f9301";
  const startAt = new Date(Date.parse(template.startAt) + 3 * 3_600_000).toISOString();
  const slug = "hisense-43-tv";
  db.drops[id] = {
    ...structuredClone(template),
    id,
    code: "DR-F9301",
    startAt,
    registrationClosesAt: startAt,
    registeredCount: 640,
    product: {
      ...structuredClone(template.product),
      name: 'Hisense 43" TV',
      referencePriceSantim: 3_800_000,
      image: `https://cdn.drop.test/products/${slug}.svg`,
      images: [`https://cdn.drop.test/products/${slug}.svg`],
      imageSmall: `https://cdn.drop.test/products/${slug}-small.svg`,
      imageMedium: `https://cdn.drop.test/products/${slug}-medium.svg`,
      imagesSmall: [`https://cdn.drop.test/products/${slug}-small.svg`],
    },
  };
}

/** Opens `/` signed out in `locale`, the mock's data as asked, until the desktop page (or, under 1024 px, Home) is in. */
async function openHome(
  page: Page,
  locale: Locale,
  { noLive = false, kits = 2, scenario }: Data = {},
) {
  await presetLocale(page, locale);
  await bridgeIs(page, "outside");
  if (scenario) {
    await page.addInitScript(
      (value) => window.sessionStorage.setItem("drop.mocks", JSON.stringify([value])),
      scenario,
    );
  }
  const held = await holdRequests(page, "");
  await page.goto("/");
  await held.held();
  await page.waitForFunction(() => window.__dropMocks?.ready === true);
  await page.evaluate(addUpcoming);
  if (kits > 0) await page.evaluate(addKits, kits);
  if (noLive) {
    await page.evaluate(() => {
      const db = window.__dropMocks!.db;
      for (const [id, drop] of Object.entries(db.drops)) {
        if (drop.status === "LIVE" || drop.status === "PAUSED") delete db.drops[id];
      }
    });
  }
  await held.release();
  // The shell bar's Sign in is a button (it opens the sheet, F94); the phone header's at 768 a link.
  const signIn = { name: MESSAGES[locale].home.signIn, exact: true };
  await expect(page.getByRole("button", signIn).or(page.getByRole("link", signIn))).toBeVisible();
  await settleImages(page);
}

/**
 * Every picture shown painted: the page scrolled through once (the cards' lazy pictures), then back to the top. The
 * slides not shown are hidden, and their lazy pictures wait for their turn.
 */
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

// The shell's desktop top bar (F94 plan D1: the guest Home's since F93, every desktop page's now).
const topBar = (page: Page) => page.locator("header[data-desktop-bar]");
const hero = (page: Page, locale: Locale) =>
  page.getByRole("region", { name: MESSAGES[locale].home.hero.carL });
const signUpFree = (page: Page, locale: Locale) =>
  page.locator("[data-sign-up-block]").getByRole("link", { name: MESSAGES[locale].home.cta });

/** The hero paused under the mouse (its own pause), resting low on it, clear of the slides' links. */
async function pauseHero(page: Page, locale: Locale) {
  const region = hero(page, locale);
  const box = (await region.boundingBox())!;
  await region.hover({ position: { x: 8, y: box.height - 4 } });
}

/** Slide `index` (0-based) by → on the focused hero, once the move has ended (as home-hero.spec.ts's `show`). */
async function showSlide(page: Page, locale: Locale, index: number) {
  const region = hero(page, locale);
  await pauseHero(page, locale);
  await region.focus();
  const slides = region.locator("[data-hero-track] > [data-slide]");
  const from = await slides.evaluateAll((all) =>
    all.findIndex(
      (slide) =>
        slide.getAttribute("data-slide") !== "copy" && slide.getAttribute("aria-hidden") !== "true",
    ),
  );
  for (let step = from; step !== index; step += index > from ? 1 : -1) {
    await region.press(index > from ? "ArrowRight" : "ArrowLeft");
  }
  await region.blur();
  await expect(slides.nth(index)).not.toHaveAttribute("aria-hidden", "true");
  await expect
    .poll(() =>
      slides.evaluateAll(
        (all, shown) =>
          all.every(
            (slide, i) => i === shown || (slide as HTMLElement).style.visibility === "hidden",
          ),
        index,
      ),
    )
    .toBe(true);
  return slides.nth(index);
}

/** The visible links and buttons on screen with the mint fill (`--c-mint`), by their names. */
async function mintInView(page: Page) {
  return page.evaluate(() => {
    const mint = getComputedStyle(document.documentElement).getPropertyValue("--c-mint").trim();
    const probe = document.createElement("span");
    probe.style.color = mint;
    document.body.append(probe);
    const rgb = getComputedStyle(probe).color;
    probe.remove();
    return [...document.querySelectorAll<HTMLElement>("a[href], button")]
      .filter((el) => {
        const box = el.getBoundingClientRect();
        return (
          el.checkVisibility() &&
          box.bottom > 0 &&
          box.top < window.innerHeight &&
          getComputedStyle(el).backgroundColor === rgb
        );
      })
      .map((el) => el.innerText.trim());
  });
}

for (const locale of LOCALES) {
  const copy = MESSAGES[locale];

  for (const screen of WIDTHS) {
    test.describe(`desktop Home at ${screen.width} in ${locale} (F93 AC1)`, () => {
      test.use({ ...desktopAt(screen), ...screenUse(locale) });

      test(`the board's page, whole (${screen.width}, ${locale})`, async ({ page }, testInfo) => {
        await openHome(page, locale);
        await expect(page.locator("[data-desktop-home]")).toBeVisible();
        // No BottomNav: the top bar carries the navigation, one "Main" landmark.
        await expect(page.getByRole("navigation", { name: copy.common.navLabel })).toHaveCount(1);
        await expect(
          topBar(page).getByRole("navigation", { name: copy.common.navLabel }),
        ).toBeVisible();
        // Three cards a row, nothing past the content box (1,200 px at most; 48 px each side under 1280).
        const content = (await page.locator("main").boundingBox())!;
        // 1,200 px from 1280 (the board's grid); 48 px each side below.
        expect(Math.round(content.width)).toBe(screen.width >= 1280 ? 1200 : screen.width - 96);
        expect(Math.round(content.x)).toBe(Math.round((screen.width - content.width) / 2));
        const cards = page.locator("main section article[data-card]");
        await expect(cards).toHaveCount(5); // three drops (one added), two kits
        const row = await cards.evaluateAll((all) =>
          all.slice(0, 3).map((card) => card.getBoundingClientRect().toJSON() as DOMRect),
        );
        expect(new Set(row.map((box) => Math.round(box.top))).size, "one row").toBe(1);
        for (const box of row) {
          expect(box.left).toBeGreaterThanOrEqual(content.x - 0.5);
          expect(box.right).toBeLessThanOrEqual(content.x + content.width + 0.5);
        }
        await pauseHero(page, locale);
        await checkScreen(page, testInfo, {
          name: `desktop-home-${screen.width}-full`,
          locale,
          screen,
          fullPage: true,
        });
      });
    });
  }

  test.describe(`desktop Home at 1440 in ${locale} (F93)`, () => {
    test.use({ ...desktopAt(WIDE), ...screenUse(locale) });

    test(`the first screen (${locale})`, async ({ page }, testInfo) => {
      await openHome(page, locale);
      await pauseHero(page, locale);
      await checkScreen(page, testInfo, { name: "desktop-home-1440", locale, screen: WIDE });
    });

    test(`AC3: the slides, and the Sign up block never moves (${locale})`, async ({
      page,
    }, testInfo) => {
      await openHome(page, locale);
      const slides = hero(page, locale).locator("[data-hero-track] > [data-slide]");
      // English runs with motion on (the loop's copy after the last slide), Amharic with reduced motion.
      await expect(slides).toHaveCount(4 + (locale === "en" ? 1 : 0));
      const block = page.locator("[data-sign-up-block]");
      const boxes: string[] = [];
      for (const [index, kind] of ["poster", "live", "winner", "kit"].entries()) {
        const slide = await showSlide(page, locale, index);
        await expect(slide).toHaveAttribute("data-slide", kind);
        boxes.push(JSON.stringify(await block.boundingBox()));
        // The dots: 8 px, the shown one 22 px, under the picture.
        const dots = await page
          .locator("[data-hero-dots] > span")
          .evaluateAll((all) => all.map((dot) => Math.round(dot.getBoundingClientRect().width)));
        expect(dots).toEqual([0, 1, 2, 3].map((i) => (i === index ? 22 : 8)));
        if (index > 0) {
          await checkScreen(page, testInfo, {
            name: `desktop-home-slide-${kind}`,
            locale,
            screen: WIDE,
          });
        }
      }
      expect(new Set(boxes).size, `the block on each slide: ${boxes.join(" ")}`).toBe(1);
      // Outside the moving track, and the region keeps every slide 380 px tall.
      await expect(page.locator("[data-hero-track] [data-sign-up-block]")).toHaveCount(0);
      const heights = await slides.evaluateAll((all) =>
        all.map((slide) => Math.round(slide.getBoundingClientRect().height)),
      );
      expect(new Set(heights)).toEqual(new Set([380]));
    });

    test(`AC4: the top bar sticks, white with its hairline once scrolled; Drops' dot while a drop is live (${locale})`, async ({
      page,
    }, testInfo) => {
      await openHome(page, locale);
      const bar = topBar(page);
      const drops = bar.getByRole("link", { name: copy.common.navDrops });
      await expect(drops.locator("[data-live-dot]")).toBeVisible();
      await expect(bar.getByRole("link", { name: copy.common.navHome })).toHaveAttribute(
        "aria-current",
        "page",
      );
      const look = () =>
        bar.evaluate((el) => {
          const style = getComputedStyle(el);
          return {
            top: Math.round(el.getBoundingClientRect().top),
            height: Math.round(el.getBoundingClientRect().height),
            background: style.backgroundColor,
            shadow: style.boxShadow,
          };
        });
      // At the top (once the scroll through the pictures has settled): on the page, no fill, no line.
      await expect.poll(look).toEqual({
        top: 0,
        height: 76,
        background: "rgba(0, 0, 0, 0)",
        shadow: "none",
      });
      // To the kits row: the bar stays on top, now white with the 1 px line under it.
      await page
        .getByRole("heading", { name: copy.home.kits.title })
        .evaluate((el) => el.scrollIntoView({ block: "start" }));
      await expect(bar).toHaveAttribute("data-scrolled", "true");
      await expect.poll(look).toEqual({
        top: 0,
        height: 76,
        background: "rgb(255, 255, 255)",
        shadow: "rgb(227, 229, 238) 0px -1px 0px 0px inset",
      });
      await page.mouse.move(2, 2);
      await checkScreen(page, testInfo, { name: "desktop-home-1440-kits", locale, screen: WIDE });
    });

    test(`AC4: no live drop, no dot (${locale})`, async ({ page }, testInfo) => {
      await openHome(page, locale, { noLive: true });
      await expect(
        topBar(page).getByRole("link", { name: copy.common.navDrops }).locator("[data-live-dot]"),
      ).toHaveCount(0);
      await pauseHero(page, locale);
      await checkScreen(page, testInfo, { name: "desktop-home-nolive", locale, screen: WIDE });
    });

    test(`AC5: sign-in is a centred 480 px modal; Tab stays in it; Escape closes it back to the same place (${locale})`, async ({
      page,
    }, testInfo) => {
      await openHome(page, locale);
      await page
        .getByRole("heading", { name: copy.home.winners })
        .evaluate((el) => el.scrollIntoView({ block: "center" }));
      const scrolled = await page.evaluate(() => window.scrollY);
      expect(scrolled).toBeGreaterThan(500);
      await topBar(page).getByRole("button", { name: copy.home.signIn, exact: true }).click();
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      await expect(page).toHaveURL(/sheet=signin/);
      await expect
        .poll(() => dialog.evaluate((el) => el.getAnimations({ subtree: true }).length))
        .toBe(0);
      const box = (await dialog.boundingBox())!;
      expect(Math.round(box.width)).toBe(480);
      expect(Math.round(box.x)).toBe((WIDE.width - 480) / 2);
      // Centred top to bottom, not anchored to the bottom.
      expect(Math.abs(box.y - (WIDE.height - (box.y + box.height)))).toBeLessThanOrEqual(1);
      await checkScreen(page, testInfo, { name: "desktop-home-signin", locale, screen: WIDE });
      // Focus stays inside through more Tabs than it has stops, either way.
      for (let i = 0; i < 12; i++) {
        await page.keyboard.press("Tab");
        expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
      }
      for (let i = 0; i < 6; i++) {
        await page.keyboard.press("Shift+Tab");
        expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
      }
      await page.keyboard.press("Escape");
      await expect(dialog).toHaveCount(0);
      await expect(page).toHaveURL((url) => url.pathname === "/" && url.search === "");
      expect(await page.evaluate(() => window.scrollY)).toBe(scrolled);
    });

    test(`AC6: cards lift, links underline and buttons darken on hover; everything clickable has the pointer (${locale})`, async ({
      page,
    }) => {
      await openHome(page, locale);
      const notPointer = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('a[href], button, [role="button"]')]
          .filter((el) => el.checkVisibility() && getComputedStyle(el).cursor !== "pointer")
          .map((el) => el.outerHTML.slice(0, 120)),
      );
      expect(notPointer).toEqual([]);
      const card = page.locator("main section article[data-card]").first();
      await card.scrollIntoViewIfNeeded();
      await page.mouse.move(2, 400);
      const rest = await card.evaluate((el) => getComputedStyle(el).boxShadow);
      await card.hover({ position: { x: 20, y: 20 } });
      await expect
        .poll(() =>
          card.evaluate((el) => ({
            lifted: getComputedStyle(el).translate,
            shadow: getComputedStyle(el).boxShadow,
          })),
        )
        // The 2 px lift moves, so not under reduced motion (Amharic runs with it): the shadow says hover there.
        .toEqual({
          lifted: locale === "am" ? "none" : "0px -2px",
          shadow: expect.not.stringMatching(rest),
        });
      const seeAll = page.getByRole("link", {
        name: copy.home.allDrops.replace("{count}", "5"),
      });
      expect(await seeAll.evaluate((el) => getComputedStyle(el).textDecorationLine)).toBe("none");
      await seeAll.hover();
      await expect
        .poll(() => seeAll.evaluate((el) => getComputedStyle(el).textDecorationLine))
        .toBe("underline");
      // Buttons darken: the hero's Sign up free, a card's soft Join, the top bar's Sign in (its pill).
      const fill = (target: Locator) =>
        target.evaluate((el) => getComputedStyle(el).backgroundColor);
      const signIn = topBar(page).getByRole("button", { name: copy.home.signIn, exact: true });
      const buttons: [name: string, target: Locator, painted: Locator][] = [
        ["Sign up free", signUpFree(page, locale), signUpFree(page, locale)],
        [
          "a card's Join",
          page.locator("main section article[data-card] a.bg-mint-soft").first(),
          page.locator("main section article[data-card] a.bg-mint-soft").first(),
        ],
        ["Sign in", signIn, signIn.locator("span").first()],
      ];
      for (const [name, target, painted] of buttons) {
        await target.scrollIntoViewIfNeeded();
        await page.mouse.move(2, 2);
        const before = await fill(painted);
        await target.hover();
        await expect.poll(() => fill(painted), { message: `${name} on hover` }).not.toBe(before);
      }
    });

    test(`AC7: no clock and no bell for a guest; Sign up free is the one mint button in view (${locale})`, async ({
      page,
    }) => {
      await openHome(page, locale);
      const liveCard = page.locator('main section article[data-card="live"]');
      await expect(liveCard).toHaveCount(1);
      await expect(liveCard.locator("[data-digits]")).toHaveCount(0);
      // No live clock anywhere (the start countdowns of the upcoming cards are not a clock: the phone's too).
      await expect(page.getByText(copy.home.liveClock)).toHaveCount(0);
      await expect(page.getByRole("button", { name: /remind/i })).toHaveCount(0);
      await expect(page.getByRole("link", { name: /remind/i })).toHaveCount(0);
      await pauseHero(page, locale);
      expect(await mintInView(page)).toEqual([copy.home.cta]);
      // At the final card: its own Sign up free, the only mint one there.
      await page
        .getByRole("heading", { name: new RegExp(copy.home.finalA) })
        .evaluate((el) => el.scrollIntoView({ block: "center" }));
      await page.mouse.move(2, 2);
      expect(await mintInView(page)).toEqual([expect.stringContaining(copy.home.cta)]);
      // The cards' Join buttons are soft (mint-soft), each to sign-in.
      const joins = page.locator("main section article[data-card] a[aria-describedby]");
      for (const join of await joins.all()) {
        expect(await join.getAttribute("href")).toMatch(/sheet=signin/);
        expect(await join.getAttribute("class")).toContain("bg-mint-soft");
      }
    });

    test(`the lists failed offline: the G-state in the page (${locale})`, async ({
      page,
    }, testInfo) => {
      await presetLocale(page, locale);
      await bridgeIs(page, "outside");
      await page.addInitScript(
        (value) => window.sessionStorage.setItem("drop.mocks", JSON.stringify([value])),
        "drops:NETWORK",
      );
      await page.goto("/");
      await expect(page.locator("[data-desktop-home]")).toBeVisible();
      await expect(page.getByRole("heading", { name: copy.states.offTitle })).toBeVisible();
      await page.mouse.move(2, 2);
      await checkScreen(page, testInfo, { name: "desktop-home-error", locale, screen: WIDE });
    });
  });

  test.describe(`768 in ${locale}: the phone layout in the 480 px column (F93 AC2, AC5)`, () => {
    test.use({ ...desktopAt(TABLET), ...screenUse(locale) });

    test(`the phone Home centred at 480 px, its BottomNav in the column (${locale})`, async ({
      page,
    }, testInfo) => {
      await openHome(page, locale);
      await expect(page.locator("[data-desktop-home]")).toHaveCount(0);
      const left = (TABLET.width - 480) / 2;
      for (const part of [
        page.locator("[data-shell=header]").first(),
        page.locator("main"),
        page.locator("[data-shell=nav] > nav"),
      ] as Locator[]) {
        const box = (await part.boundingBox())!;
        expect(Math.round(box.x), "inside the column").toBeGreaterThanOrEqual(left);
        expect(Math.round(box.x + box.width), "inside the column").toBeLessThanOrEqual(left + 480);
      }
      const nav = (await page.locator("[data-shell=nav] > nav").boundingBox())!;
      expect([Math.round(nav.x), Math.round(nav.width)]).toEqual([left, 480]);
      await checkScreen(page, testInfo, { name: "desktop-home-768", locale, screen: TABLET });
    });

    test(`sign-in is still the bottom sheet (${locale})`, async ({ page }, testInfo) => {
      await openHome(page, locale);
      await page.getByRole("link", { name: copy.home.signIn, exact: true }).click();
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      await expect
        .poll(() => dialog.evaluate((el) => el.getAnimations({ subtree: true }).length))
        .toBe(0);
      const box = (await dialog.boundingBox())!;
      expect(Math.round(box.width)).toBe(420);
      expect(Math.round(box.y + box.height)).toBe(TABLET.height);
      await checkScreen(page, testInfo, {
        name: "desktop-home-768-signin",
        locale,
        screen: TABLET,
      });
    });
  });
}
