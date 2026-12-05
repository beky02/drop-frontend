import type { APIRequestContext, Page, TestInfo } from "@playwright/test";
import type {} from "../packages/api/src/mocks/browser";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { liveStory } from "../packages/live/src/testing/index";
import { checkScreen } from "./check-screen";
import { expect, screenUse, test } from "./fixtures";
import { fakeLive, scopeFor, useLiveScope } from "./live";
import { LOCALES, MESSAGES, presetLocale, type Locale } from "./routes";
import { holdRequests } from "./welcome";

// F80 AC2: the signed-in Home's top (V3's boards "Home (Next up outbid)" and "Home · first visit" without the starter
// card) at 360 × 800 in en and am, each state ending in checkScreen(): the greeting, Next up as outbid, leading, claim,
// waiting and join (a first visit, with Get started), and Your drops' small cards. The mock build's data, changed while
// every request is held; the room's `you` and snapshot from the test's own fake live scope.

const STATES = ["outbid", "leading", "claim", "waiting", "first"] as const;
type State = (typeof STATES)[number];

const AT = 2200;

/** The fake live scope answering Galaxy's sub: the room (snapshot + you) for a drop the user is in, else the lobby. */
async function serveGalaxy(
  page: Page,
  request: APIRequestContext,
  testInfo: TestInfo,
  state: State,
) {
  const scope = scopeFor(testInfo);
  await useLiveScope(page, scope);
  const fake = fakeLive(request, scope);
  await fake.reset();
  const story = liveStory({ dropId: FIXTURE_IDS.galaxy, startedAtMs: Date.now() - AT * 1000 });
  const leading = state === "leading" || state === "claim";
  await fake.reply(
    FIXTURE_IDS.galaxy,
    state === "first" || state === "waiting"
      ? [story.lobby(100, AT)]
      : [
          story.snapshot(100, AT, { leaderHandle: leading ? "Selam_42" : "Meron_19" }),
          story.you(100, AT, { isLeader: leading }),
        ],
  );
}

/** Opens `/` as the mock user in `locale` and brings Next up to `state`. */
async function reach(
  page: Page,
  request: APIRequestContext,
  testInfo: TestInfo,
  locale: Locale,
  state: State,
) {
  await serveGalaxy(page, request, testInfo, state);
  await presetLocale(page, locale);
  // Every request held (`/me` for the claim and onboarding, `/me/drops`, the lists) until the db says the state.
  const held = await holdRequests(page, "");
  await page.goto("/");
  await held.held();
  await page.evaluate(
    ({ state, ids }) => {
      const db = window.__dropMocks!.db;
      const join = (id: string) => {
        db.myDrops[id] = {
          registeredAt: new Date().toISOString(),
          entryPaidSantim: db.drops[id]!.entryFeeSantim,
          bidsUsed: 0,
          spentSantim: db.drops[id]!.entryFeeSantim,
        };
      };
      // The mock's won prize ranks above leading and waiting: only the claim state keeps it, on a prize of its own (not
      // the live Galaxy A17 the player is also in: design review D7).
      for (const claim of Object.values(db.claims)) {
        if (state !== "claim") claim.status = "DELIVERED";
        else {
          const won = db.drops[claim.dropId]!;
          won.product = { ...won.product, name: "Tecno Spark 30, 256 GB" };
        }
      }
      if (state === "leading" || state === "claim") db.leaders[ids.galaxy] = db.me.handle;
      if (state === "outbid" || state === "leading" || state === "claim") join(ids.lgTv); // Your drops: two small cards
      if (state === "waiting") {
        // Not in the live drop; the LG TV joined and starting in 10 minutes.
        delete db.myDrops[ids.galaxy];
        db.drops[ids.lgTv]!.startAt = new Date(Date.now() + 10 * 60_000).toISOString();
        join(ids.lgTv);
      }
      if (state === "first") {
        db.me.onboarding = { dropJoined: false, checklistHidden: false };
        db.me.stats = { ...db.me.stats, dropsJoined: 0 }; // GET /me derives dropJoined from it (0.13.29)
        for (const id of Object.keys(db.myDrops)) delete db.myDrops[id];
      }
    },
    { state, ids: FIXTURE_IDS },
  );
  await held.release();
}

const CARD: Record<State, string> = {
  outbid: "next-outbid",
  leading: "next-leading",
  claim: "next-claim",
  waiting: "next-waiting",
  first: "next-join-live",
};

/** Home has loaded: the wallet chip, Next up's card (its clock from the fake server when live), the photos painted. */
async function settled(page: Page, locale: Locale, state: State) {
  const copy = MESSAGES[locale];
  await expect(
    page.getByRole("link", { name: new RegExp(`^${copy.common.nav.wallet} ETB`) }),
  ).toBeVisible();
  const card = page.locator(`[data-card="${CARD[state]}"]`);
  await expect(card).toBeVisible({ timeout: 15_000 });
  if (state !== "claim") {
    await expect(card.locator("[data-digits]").first()).toBeVisible();
    await expect(card.locator("[data-digits]").first()).not.toHaveText(/–/, { timeout: 10_000 });
  }
  await page.waitForFunction(() =>
    [...document.images]
      .filter((image) => image.getBoundingClientRect().top < window.innerHeight * 2)
      .every((image) => image.complete),
  );
  return card;
}

for (const locale of LOCALES) {
  test.describe(`V3 signed-in Home's top in ${locale} (F80)`, () => {
    test.use(screenUse(locale));
    for (const state of STATES) {
      test(`home-signed-in-${state}-${locale}`, async ({ page, request }, testInfo) => {
        const copy = MESSAGES[locale];
        await reach(page, request, testInfo, locale, state);
        const card = await settled(page, locale, state);
        const nb = (text: string | null) => text?.replaceAll(" ", " ") ?? "";
        switch (state) {
          case "outbid": {
            const bidBack = card.getByRole("link", {
              name: new RegExp(copy.home.nuBidBack.split(" {")[0]!),
            });
            expect(nb(await bidBack.textContent())).toMatch(/ETB 10$/);
            await expect(card).toContainText("Meron_19");
            break;
          }
          case "leading":
            await expect(card).toContainText(copy.home.mLead);
            await expect(card.getByRole("link", { name: copy.home.backLive })).toBeVisible();
            break;
          case "claim":
            await expect(card.getByRole("link", { name: copy.home.nuClaim })).toBeVisible();
            break;
          case "waiting":
            await expect(card.getByRole("link", { name: copy.home.nuToWaiting })).toBeVisible();
            break;
          case "first":
            await expect(page.getByText(copy.home.greetFirst)).toBeVisible();
            await expect(page.getByRole("heading", { name: copy.home.gsTitle })).toBeVisible();
            break;
        }
        if (state !== "first") {
          // Your drops' small cards (no state lines, no prices): "You're in" on each.
          const mine = page.getByRole("region", { name: copy.home.yours });
          await expect(mine.locator('[data-card="small"]').first()).toContainText(copy.home.mIn);
        }
        await checkScreen(page, testInfo, { name: `home-signed-in-${state}`, locale });
      });
    }
  });
}
