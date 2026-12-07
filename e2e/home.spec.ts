import type { APIRequestContext, Page, TestInfo } from "@playwright/test";
import type {} from "../packages/api/src/mocks/browser";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { liveStory } from "../packages/live/src/testing/index";
import { checkScreen } from "./check-screen";
import { expect, screenUse, test } from "./fixtures";
import { fakeLive, scopeFor, useLiveScope } from "./live";
import { LOCALES, MESSAGES, presetLocale, type Locale } from "./routes";
import { bridgeIs, codeField, OWN_NUMBER, RIGHT_CODE, sendCode, sheet } from "./auth";
import { holdRequests } from "./welcome";

// F26a AC1, F77 AC1: Home (V3's cards, winners and guest body; F80's Get started and Your drops) at 360 × 800 in
// en and am, every state ending in checkScreen(). AC5: a live card's clock matches the server's with a skewed phone
// clock. F77 AC4: a guest's Join → sign-in → that drop's join. The mock build's data; states reached with the mock's
// scenarios, its db, and a held request.

const SLOW_MS = 3000;

const STATES = [
  "first",
  "returning",
  "returning-leading",
  "returning-soon",
  "returning-winners",
  "empty",
  "loading",
  "slow",
  "error",
  "offline",
  "winners-failed",
  "mine-failed",
] as const;
type State = (typeof STATES)[number];

const SCENARIOS: Partial<Record<State, string>> = {
  error: "drops:FORBIDDEN",
  offline: "drops:NETWORK",
  "winners-failed": "winners:NETWORK",
  "mine-failed": "myDrops:NETWORK",
};

/** Home has loaded: the AppHeader's WalletChip with its amount (a guest: Sign in), and the photos near the screen painted. */
async function settled(page: Page, locale: Locale, guest = false) {
  await expect(
    guest
      ? // Exact: F81's "Sign in to vote" is a link too.
        page.getByRole("link", { name: MESSAGES[locale].home.signIn, exact: true })
      : page.getByRole("link", { name: new RegExp(`^${MESSAGES[locale].common.nav.wallet} ETB`) }),
  ).toBeVisible();
  await page.waitForFunction(() =>
    [...document.images]
      .filter((image) => image.getBoundingClientRect().top < window.innerHeight * 2)
      .every((image) => image.complete),
  );
  // A signed-in live card on screen: its clock from the fake live server's first message, not the clock's shape (a
  // guest's live card has none: F77 D9).
  const liveCard = page.locator('[data-card^="live"]');
  if (!guest && (await liveCard.count()) > 0) {
    await expect(liveCard.locator("[data-digits]").first()).toBeVisible({ timeout: 10_000 });
  }
}

/** The test's own fake live scope, answering the sample live drop's sub with its lobby (the card's clock). */
async function liveLobby(page: Page, request: APIRequestContext, testInfo: TestInfo) {
  const scope = scopeFor(testInfo);
  await useLiveScope(page, scope);
  const fake = fakeLive(request, scope);
  await fake.reset();
  const story = liveStory({ dropId: FIXTURE_IDS.galaxy, startedAtMs: Date.now() - 2_200_000 });
  const lobby = story.lobby(100, 2200);
  await fake.reply(FIXTURE_IDS.galaxy, [lobby]);
  return lobby;
}

/** Opens `/` as the mock user in `locale` and brings Home to `state`. */
async function reach(
  page: Page,
  request: APIRequestContext,
  testInfo: TestInfo,
  locale: Locale,
  state: State,
) {
  const copy = MESSAGES[locale];
  await liveLobby(page, request, testInfo);
  await presetLocale(page, locale);
  const scenario = SCENARIOS[state];
  if (scenario) {
    await page.addInitScript(
      (value) => window.sessionStorage.setItem("drop.mocks", JSON.stringify([value])),
      scenario,
    );
  }
  const first = state === "first";
  // A first visit holds every request: `/me` for its onboarding and `/me/drops` for its empty list (a `/me` hold alone
  // let `/me/drops` answer the fixture's joined drop before the db change below: F12d).
  // Leading holds `/me` too: its claim (the mock's won prize ranks above leading) is cleared below (F80).
  const holdAll = first || state === "returning-leading";
  const held = holdAll ? await holdRequests(page, "") : await holdRequests(page, "/drops");
  await page.goto("/");
  await held.held();
  if (state === "loading" || state === "slow") {
    if (state === "slow") await page.waitForTimeout(SLOW_MS + 300);
    return;
  }
  // The `/drops` hold also holds `/me/drops` (it matches the path's end): both lists see these changes.
  await page.evaluate(
    ({ first, empty, returning, leading, ids }) => {
      const db = window.__dropMocks!.db;
      if (first) {
        // A first visit: no drop joined yet (review D2), so no Your drops and every card offers to join.
        db.me.onboarding = { dropJoined: false, checklistHidden: false };
        db.me.stats = { ...db.me.stats, dropsJoined: 0 }; // GET /me derives dropJoined from it (0.13.29; F47b)
        for (const id of Object.keys(db.myDrops)) delete db.myDrops[id];
      }
      if (returning) {
        // Next up: the live drop (outbid, or leading), so the mock's won prize (it ranks above leading) is out of the way
        // (F80, design review D7). Your drops: a joined upcoming one.
        for (const claim of Object.values(db.claims)) claim.status = "DELIVERED";
        db.myDrops[ids.lgTv] = {
          registeredAt: new Date().toISOString(),
          entryPaidSantim: db.drops[ids.lgTv]!.entryFeeSantim,
          bidsUsed: 0,
          spentSantim: db.drops[ids.lgTv]!.entryFeeSantim,
        };
      }
      if (leading) db.leaders[ids.galaxy] = db.me.handle;
      if (empty) {
        for (const [id, drop] of Object.entries(db.drops)) {
          if (drop.status === "LIVE" || drop.status === "PAUSED" || drop.status === "SCHEDULED") {
            delete db.drops[id];
          }
        }
      }
    },
    {
      first,
      empty: state === "empty",
      returning: state.startsWith("returning"),
      leading: state === "returning-leading",
      ids: FIXTURE_IDS,
    },
  );
  await held.release();

  if (first) {
    await expect(page.getByRole("heading", { name: copy.home.gsTitle })).toBeVisible();
  } else if (state === "empty") {
    await expect(page.getByRole("heading", { name: copy.drops.endTitle })).toBeVisible();
  } else if (state === "error") {
    await expect(page.getByRole("heading", { name: copy.common.errorTitle })).toBeVisible();
  } else if (state === "offline") {
    await expect(page.getByRole("heading", { name: copy.states.offTitle })).toBeVisible();
    await page.context().setOffline(true);
    await expect(page.getByText(copy.states.offTitle).first()).toBeVisible();
  } else {
    await expect(
      page.getByRole("region", { name: new RegExp(`^${copy.home.soon}`) }),
    ).toBeVisible();
  }
  if (state === "winners-failed") {
    await expect(page.getByRole("region", { name: copy.home.winners })).toHaveCount(0);
  }
  if (state === "returning-soon" || state === "returning-winners") {
    // The lower half of the board (review D1): Starting soon with its paid buttons and See all, or the winners.
    const region =
      state === "returning-soon"
        ? page.getByRole("region", { name: new RegExp(`^${copy.home.soon}`) })
        : page.getByRole("region", { name: copy.home.winners });
    await region.scrollIntoViewIfNeeded();
    if (state === "returning-soon") {
      // Its end ("See all N drops") just above the floating nav: F80's top made the page taller, and scrolled into view a
      // card's button sat half under the nav (axe's target-size). The cards above it stay whole.
      await region.evaluate((el) => {
        const nav = document
          .querySelector('[data-shell="nav"] nav, [data-shell="nav"]')!
          .getBoundingClientRect();
        window.scrollBy(0, el.getBoundingClientRect().bottom - (nav.top - 8));
      });
    }
  }
  if (state === "returning" || state === "returning-leading") {
    const mine = page.getByRole("region", { name: copy.home.yours });
    await expect(mine.getByRole("link")).toHaveCount(2); // the LG TV's small card and See all
    // V3's small cards (F80): the joined drops still to come, "You're in"; the live one is Next up's.
    await expect(mine.locator('[data-card="small"]')).toHaveCount(1);
    await expect(mine).toContainText(copy.home.mIn);
    await expect(
      page.locator(`[data-card="next-${state === "returning" ? "outbid" : "leading"}"]`),
    ).toBeVisible();
  }
  if (state === "mine-failed") {
    await expect(page.getByRole("region", { name: copy.home.yours })).toHaveCount(0);
  }
  await settled(page, locale);
  if (first) {
    // A first visit has joined nothing (F26a D2): no Your drops once Home has loaded, not only in the fixture.
    await expect(page.getByRole("region", { name: copy.home.yours })).toHaveCount(0);
  }
}

for (const locale of LOCALES) {
  test.describe(`Home in ${locale}`, () => {
    test.use(screenUse(locale));
    for (const state of STATES) {
      test(`home-${state}-${locale}`, async ({ page, request }, testInfo) => {
        await reach(page, request, testInfo, locale, state);
        await checkScreen(page, testInfo, { name: `home-${state}`, locale });
      });
    }
  });
}

// F50 (0.13.30, request 022's B: "DELIVERED only"): Recent winners' card with the Delivered pill over its photo (top-left,
// V2Home), both mock winners' drops FULFILLED while `/winners` is held.
for (const locale of LOCALES) {
  test.describe(`V2 Home's delivered winner in ${locale} (F50)`, () => {
    test.use(screenUse(locale));
    test(`home-winner-delivered-${locale}`, async ({ page, request }, testInfo) => {
      const copy = MESSAGES[locale];
      await liveLobby(page, request, testInfo);
      await presetLocale(page, locale);
      const held = await holdRequests(page, "/winners");
      await page.goto("/");
      await held.held();
      await page.waitForFunction(() => window.__dropMocks?.ready === true);
      await page.evaluate((ids) => {
        const db = window.__dropMocks!.db;
        db.results[ids.lost]!.status = "FULFILLED";
        db.results[ids.won]!.status = "FULFILLED";
      }, FIXTURE_IDS);
      await held.release();
      const region = page.getByRole("region", { name: copy.home.winners });
      await expect(region.locator("[data-delivered]").first()).toHaveText(copy.home.delivered);
      await region.scrollIntoViewIfNeeded();
      await settled(page, locale);
      await checkScreen(page, testInfo, { name: "home-winner-delivered", locale });
    });
  });
}

// F54 (0.13.32, B25): Home with a joined upcoming drop an admin moved — its card says "Moved to … · your entry carries
// over and isn't refunded" (`dropCard.moved`), the drop moved in the mock while the lists' reads are held.
for (const locale of LOCALES) {
  test.describe(`V2 Home's moved drop in ${locale} (F54)`, () => {
    test.use(screenUse(locale));
    test(`home-moved-${locale}`, async ({ page, request }, testInfo) => {
      const copy = MESSAGES[locale];
      await liveLobby(page, request, testInfo);
      await presetLocale(page, locale);
      const held = await holdRequests(page, "/drops");
      await page.goto("/");
      await held.held();
      await page.evaluate((ids) => {
        const db = window.__dropMocks!.db;
        const tv = db.drops[ids.lgTv]!;
        tv.postponedFromStartAt = new Date(Date.parse(tv.startAt) - 86_400_000).toISOString();
        db.myDrops[ids.lgTv] = {
          registeredAt: new Date().toISOString(),
          entryPaidSantim: tv.entryFeeSantim,
          bidsUsed: 0,
          spentSantim: tv.entryFeeSantim,
        };
      }, FIXTURE_IDS);
      await held.release();
      // The LG card under Starting soon, by its line's tail (in Amharic the head is a lone "ወደ ", which a live card's
      // phase pill shares: review D1).
      const tail = copy.dropCard.moved.split("{when}")[1]!.trim();
      const moved = page
        .getByRole("article")
        .filter({ hasText: 'LG 55" TV' })
        .filter({ hasText: tail })
        .first();
      await expect(moved).toBeVisible({ timeout: 15_000 });
      // Centred: scrolled only to its top, Your drops' See all sat under the sticky header (axe's target-size).
      await moved.evaluate((card) => card.scrollIntoView({ block: "center" }));
      await settled(page, locale);
      await checkScreen(page, testInfo, { name: "home-moved", locale });
    });
  });
}

// F77: V3's upcoming joined short card (the signed-in board's Starting soon: "✓ You're in", "You're in · waiting room"),
// the live drop taken out and the LG TV joined while the lists' reads are held.
for (const locale of LOCALES) {
  test.describe(`V3 Home's joined upcoming card in ${locale} (F77)`, () => {
    test.use(screenUse(locale));
    test(`home-soon-joined-${locale}`, async ({ page, request }, testInfo) => {
      const copy = MESSAGES[locale];
      await liveLobby(page, request, testInfo);
      await presetLocale(page, locale);
      const held = await holdRequests(page, "/drops");
      await page.goto("/");
      await held.held();
      await page.evaluate((ids) => {
        const db = window.__dropMocks!.db;
        for (const [id, drop] of Object.entries(db.drops)) {
          if (drop.status === "LIVE" || drop.status === "PAUSED") delete db.drops[id];
        }
        const tv = db.drops[ids.lgTv]!;
        db.myDrops[ids.lgTv] = {
          registeredAt: new Date().toISOString(),
          entryPaidSantim: tv.entryFeeSantim,
          bidsUsed: 0,
          spentSantim: tv.entryFeeSantim,
        };
      }, FIXTURE_IDS);
      await held.release();
      const card = page.locator('[data-card="upcoming-joined"]').first();
      await expect(card).toBeVisible({ timeout: 15_000 });
      await expect(card.getByRole("link", { name: copy.dropCard.inSoon })).toBeVisible();
      // Just under the sticky header with its heading in view: nothing left half under the header (axe's target-size).
      await card.evaluate((el) => {
        const header = document.querySelector('[data-shell="header"]')!.getBoundingClientRect();
        window.scrollBy(0, el.getBoundingClientRect().top - header.bottom - 64);
      });
      await settled(page, locale);
      await checkScreen(page, testInfo, { name: "home-soon-joined", locale });
    });
  });
}

test("AC5: a live card's clock matches deadlineAt − serverNow within 1 s with the phone 5 minutes fast", async ({
  page,
  request,
}, testInfo) => {
  const lobby = await liveLobby(page, request, testInfo);
  await page.clock.install({ time: Date.now() + 5 * 60_000 });
  await page.clock.resume();
  await presetLocale(page, "en");
  await page.goto("/");
  const card = page.locator('[data-card^="live"]').first();
  const digits = card.locator("[data-digits]");
  // The lobby's first clock, not the placeholder ("–:––" is visible too, before the fake live server's first message):
  // read too early, the comparison was NaN (red on main too, 5 Dec 2026; F83).
  await expect(digits).toHaveText(/^\d+:\d\d$/, { timeout: 15_000 });
  const shown = (await digits.textContent())!.split(":").map(Number);
  const shownS = shown.reduce((total, part) => total * 60 + part, 0);
  const expectedS = (Date.parse(lobby.deadlineAt!) - Date.now()) / 1000;
  expect(Math.abs(shownS - expectedS)).toBeLessThanOrEqual(1.5);
});

// F77 AC1: V3's guest Home (the board "Guest home (hero slides)" without its hero, F78's): the guest header, Sign up
// free, the links and ticks rows, Live & coming up (a short card, then rows), the winners or the first-winners card,
// the final card and the footer. F83 AC3: "Start a business" with two kits. The mock build signed out (outside telebirr).
// F87 AC2: the final card whole, under the header, as the Final board draws it.
const GUEST_STATES = [
  "guest",
  "guest-lower",
  "guest-nowinners",
  "guest-empty",
  "kits",
  "guest-final",
] as const;
type GuestState = (typeof GUEST_STATES)[number];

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

async function reachGuest(page: Page, locale: Locale, state: GuestState) {
  const copy = MESSAGES[locale];
  await presetLocale(page, locale);
  await bridgeIs(page, "outside");
  const held = await holdRequests(page, "");
  await page.goto("/");
  await held.held();
  await page.waitForFunction(() => window.__dropMocks?.ready === true);
  // F83 AC3: two business kits for "Start a business".
  if (state === "kits") await page.evaluate(addKits, 2);
  await page.evaluate(
    ({ empty, noWinners }) => {
      const db = window.__dropMocks!.db;
      if (noWinners) for (const id of Object.keys(db.results)) delete db.results[id];
      if (empty) {
        for (const [id, drop] of Object.entries(db.drops)) {
          if (drop.status === "LIVE" || drop.status === "PAUSED" || drop.status === "SCHEDULED") {
            delete db.drops[id];
          }
        }
      }
    },
    { empty: state === "guest-empty", noWinners: state === "guest-nowinners" },
  );
  await held.release();
  if (state === "guest-empty") {
    await expect(page.getByRole("heading", { name: copy.drops.endTitle })).toBeVisible();
  } else {
    await expect(
      page.getByRole("region", { name: new RegExp(`^${copy.home.liveUp}`) }),
    ).toBeVisible();
  }
  if (state === "guest-nowinners") {
    const first = page.getByRole("link", { name: new RegExp(copy.home.noWinT) });
    await first.scrollIntoViewIfNeeded();
  }
  if (state === "kits") {
    const kits = page.getByRole("region", { name: new RegExp(`^${copy.home.kits.title}`) });
    await expect(kits.getByRole("article")).toHaveCount(2);
    // Just under the sticky header: its See all never half under it (axe's target-size).
    await kits.evaluate((el) => {
      const header = document.querySelector('[data-shell="header"]')!.getBoundingClientRect();
      window.scrollBy(0, el.getBoundingClientRect().top - header.bottom - 16);
    });
  }
  if (state === "guest-lower") {
    // Home's footer sits in <main> (no contentinfo landmark there), loaded in its own chunk.
    await page.locator("main footer").scrollIntoViewIfNeeded();
  }
  const final = page.getByRole("region", { name: new RegExp(`^${copy.home.finalA}`) });
  if (state === "guest-final") await expect(final.getByText(copy.home.finalSub)).toBeVisible();
  await settled(page, locale, true);
  // Then the page's very end, once everything above the footer has come in (review Q4).
  if (state === "guest-lower")
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  if (state === "guest-final") {
    // The card 16 px under the sticky header (or as far as the page's end lets it), once the parts above it, each in
    // its own chunk, have come in (F87 review Q1); then the whole card between the header and the nav.
    await final.evaluate((el) => {
      const header = document.querySelector('[data-shell="header"]')!.getBoundingClientRect();
      window.scrollBy(0, el.getBoundingClientRect().top - header.bottom - 16);
    });
    await expect
      .poll(() =>
        final.evaluate((el, navLabel) => {
          const card = el.getBoundingClientRect();
          const header = document.querySelector('[data-shell="header"]')!.getBoundingClientRect();
          const nav = document
            .querySelector(`nav[aria-label="${navLabel}"]`)!
            .getBoundingClientRect();
          return card.top >= header.bottom && card.bottom <= nav.top;
        }, copy.common.navLabel),
      )
      .toBe(true);
  }
  // The floating BottomNav for a guest on Home too, Home current (F84, the owner, 5 Dec 2026; was F77 D6's none).
  const nav = page.getByRole("navigation", { name: copy.common.navLabel });
  await expect(nav).toBeVisible();
  await expect(nav.getByRole("link", { name: copy.common.navHome })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(nav.locator('[aria-current="page"]')).toHaveCount(1);
  if (state === "guest-lower") {
    // At the page's end the footer's last line sits above the nav: nothing hidden under it (F84 AC2).
    const foot = (await page.locator("main footer > p").last().boundingBox())!;
    const bar = (await nav.boundingBox())!;
    expect(foot.y + foot.height).toBeLessThanOrEqual(bar.y);
  }
}

for (const locale of LOCALES) {
  test.describe(`V3 guest Home in ${locale} (F77)`, () => {
    test.use(screenUse(locale));
    for (const state of GUEST_STATES) {
      test(`home-${state}-${locale}`, async ({ page }, testInfo) => {
        await reachGuest(page, locale, state);
        await checkScreen(page, testInfo, { name: `home-${state}`, locale });
      });
    }
  });
}

test("F77 AC4: a guest's Join → the sign-in sheet → back to that drop's join sheet", async ({
  page,
}) => {
  const copy = MESSAGES.en;
  await presetLocale(page, "en");
  await bridgeIs(page, "outside");
  await page.goto("/");
  const list = page.getByRole("region", { name: new RegExp(`^${copy.home.liveUp}`) });
  const lg = list.getByRole("article").filter({ hasText: 'LG 55" TV' });
  // That drop's own code (review S8): the way back is to the card tapped, not any drop's join.
  const detail = await lg.getByRole("link", { name: 'LG 55" TV' }).getAttribute("href");
  const code = new URL(detail!, "https://drop.invalid").searchParams.get("code")!;
  await lg.getByRole("link", { name: "Join · ETB 10" }).click();
  // F79's sheet over Home, with the join heading and that drop's join as `next`.
  await expect(page).toHaveURL(
    new RegExp(
      `/\\?sheet=signin&step=start&reason=join&next=%2Fdrop%2F%3Fcode%3D${code}%26sheet%3Djoin$`,
    ),
  );
  await expect(sheet(page, copy.auth.signIn.joinTitle)).toBeVisible();
  await sendCode(page, "en", OWN_NUMBER);
  await codeField(page).fill(RIGHT_CODE);
  await expect(page).toHaveURL(new RegExp(`/drop/\\?code=${code}&sheet=join$`));
  await expect(page.getByRole("dialog", { name: "Join this drop" })).toBeVisible();
});
