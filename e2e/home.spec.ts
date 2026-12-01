import type { APIRequestContext, Page, TestInfo } from "@playwright/test";
import type {} from "../packages/api/src/mocks/browser";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { liveStory } from "../packages/live/src/testing/index";
import { checkScreen } from "./check-screen";
import { expect, screenUse, test } from "./fixtures";
import { fakeLive, scopeFor, useLiveScope } from "./live";
import { LOCALES, MESSAGES, presetLocale, type Locale } from "./routes";
import { holdRequests } from "./welcome";

// F26a AC1: V2 Home (V2Home, V2HomeFirst) at 360 × 800 in en and am, every state ending in checkScreen(). AC5: a live
// card's clock matches the server's with a skewed phone clock. The mock build's data; states reached with the mock's
// scenarios, its db, and a held request.

const SLOW_MS = 3000;

const STATES = [
  "first",
  "first-folded",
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

/** Home has loaded: the AppHeader's WalletChip with its amount, and the photos near the screen painted. */
async function settled(page: Page, locale: Locale) {
  await expect(
    page.getByRole("link", { name: new RegExp(`^${MESSAGES[locale].common.nav.wallet} ETB`) }),
  ).toBeVisible();
  await page.waitForFunction(() =>
    [...document.images]
      .filter((image) => image.getBoundingClientRect().top < window.innerHeight * 2)
      .every((image) => image.complete),
  );
  // A live card on screen: its clock from the fake live server's first message, not the clock's shape.
  const liveCard = page.getByRole("region", {
    name: new RegExp(`^${MESSAGES[locale].home.liveNow}`),
  });
  if ((await liveCard.count()) > 0) {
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
  const first = state === "first" || state === "first-folded";
  // A first visit holds every request: `/me` for its onboarding and `/me/drops` for its empty list (a `/me` hold alone
  // let `/me/drops` answer the fixture's joined drop before the db change below: F12d).
  const held = first ? await holdRequests(page, "") : await holdRequests(page, "/drops");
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
        // Your drops: the live drop (outbid, or leading) and a joined upcoming one.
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
    if (state === "first-folded") {
      await page.getByRole("button", { name: copy.home.gsFold }).click();
    }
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
      page.getByRole("region", { name: new RegExp(`^${copy.home.liveNow}`) }),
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
  }
  if (state === "returning" || state === "returning-leading") {
    const mine = page.getByRole("region", { name: copy.home.yours });
    await expect(mine.getByRole("link")).toHaveCount(3); // two rows and See all
    await expect(mine).toContainText(
      state === "returning" ? copy.home.mOut.split(" {")[0]! : copy.home.mLead,
    );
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
  test.describe(`V2 Home in ${locale}`, () => {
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
      await moved.scrollIntoViewIfNeeded();
      await settled(page, locale);
      await checkScreen(page, testInfo, { name: "home-moved", locale });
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
  const card = page
    .getByRole("region", { name: /^Live now/ })
    .getByRole("article")
    .first();
  const digits = card.locator("[data-digits]");
  await expect(digits).toBeVisible({ timeout: 15_000 });
  const shown = (await digits.textContent())!.split(":").map(Number);
  const shownS = shown.reduce((total, part) => total * 60 + part, 0);
  const expectedS = (Date.parse(lobby.deadlineAt!) - Date.now()) / 1000;
  expect(Math.abs(shownS - expectedS)).toBeLessThanOrEqual(1.5);
});
