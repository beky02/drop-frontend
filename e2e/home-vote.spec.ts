import type { APIRequestContext, Page, TestInfo } from "@playwright/test";
import type {} from "../packages/api/src/mocks/browser";
import { FIXTURE_IDS, POLL_IDS } from "../packages/api/src/mocks/fixtures";
import { liveStory } from "../packages/live/src/testing/index";
import { bridgeIs, sheet } from "./auth";
import { checkScreen } from "./check-screen";
import { expect, screenUse, test } from "./fixtures";
import { fakeLive, scopeFor, useLiveScope } from "./live";
import { LOCALES, MESSAGES, presetLocale, type Locale } from "./routes";
import { holdRequests } from "./welcome";

// F81 AC3: "You pick the next prize" (V3's boards "Guest home (hero slides)" §9 and "Home (Next up outbid)" §8) at
// 360 × 800 in en and am, each state ending in checkScreen(): a guest's percents and Sign in to vote; signed in before
// the vote and after it (the mock's 201); and no poll (no section). The mock build's sample poll; the db changed while
// every request is held.

const STATES = ["guest", "before", "after", "none"] as const;
type State = (typeof STATES)[number];

/** The test's own fake live scope, answering the sample live drop's sub with its lobby (the cards' clocks). */
async function liveLobby(page: Page, request: APIRequestContext, testInfo: TestInfo) {
  const scope = scopeFor(testInfo);
  await useLiveScope(page, scope);
  const fake = fakeLive(request, scope);
  await fake.reset();
  const story = liveStory({ dropId: FIXTURE_IDS.galaxy, startedAtMs: Date.now() - 2_200_000 });
  await fake.reply(FIXTURE_IDS.galaxy, [story.lobby(100, 2200)]);
}

/** Puts `el` just under the sticky header, so nothing of it sits under the header or the floating nav. */
const underHeader = (el: HTMLElement | SVGElement) => {
  const header = document.querySelector('[data-shell="header"]')!.getBoundingClientRect();
  window.scrollBy(0, el.getBoundingClientRect().top - header.bottom - 16);
};

/** Opens `/` in `locale` (a guest outside telebirr, else the mock user) and brings the vote to `state`. */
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
  if (state === "guest") await bridgeIs(page, "outside");
  const held = await holdRequests(page, "");
  await page.goto("/");
  await held.held();
  await page.evaluate((none) => {
    const db = window.__dropMocks!.db;
    // Next up as the live drop (the mock's won prize ranks above it: out of the way, as home.spec's returning).
    for (const claim of Object.values(db.claims)) claim.status = "DELIVERED";
    if (none) db.currentPollId = null;
  }, state === "none");
  await held.release();
  const vote = page.getByRole("region", { name: copy.home.voteT });
  if (state === "none") {
    // The section's place: between the kits and the winners. The winners in view, and no vote above them.
    const winners = page.getByRole("region", { name: copy.home.winners });
    await expect(winners).toBeVisible();
    await expect(page.locator("[data-vote]")).toHaveCount(0);
    await winners.evaluate(underHeader);
  } else {
    await expect(vote).toBeVisible();
    if (state === "after") {
      await vote.getByRole("button", { name: "iPhone 17" }).click();
      await expect(vote).toContainText(copy.home.voted.replace("{label}", "iPhone 17"));
    }
    await expect(vote).toHaveAttribute("data-vote", state);
    await vote.evaluate(underHeader);
  }
  await page.waitForFunction(() =>
    [...document.images]
      .filter((image) => image.getBoundingClientRect().top < window.innerHeight * 2)
      .every((image) => image.complete),
  );
  return vote;
}

for (const locale of LOCALES) {
  test.describe(`V3 Home's vote in ${locale} (F81)`, () => {
    test.use(screenUse(locale));
    for (const state of STATES) {
      test(`home-vote-${state}-${locale}`, async ({ page, request }, testInfo) => {
        const copy = MESSAGES[locale];
        const vote = await reach(page, request, testInfo, locale, state);
        if (state === "guest") {
          await expect(vote.getByRole("link", { name: copy.home.voteBtn })).toBeVisible();
          await expect(vote.getByText("42%")).toBeVisible();
        }
        if (state === "before") {
          await expect(vote.getByRole("button")).toHaveCount(3);
          await expect(vote).not.toContainText("%");
        }
        await checkScreen(page, testInfo, { name: `home-vote-${state}`, locale });
      });
    }
  });
}

test("F81: a guest's Sign in to vote opens the sign-in sheet over Home (general); no vote sent", async ({
  page,
  request,
}, testInfo) => {
  const copy = MESSAGES.en;
  await reach(page, request, testInfo, "en", "guest");
  await page
    .getByRole("region", { name: copy.home.voteT })
    .getByRole("link", { name: copy.home.voteBtn })
    .click();
  await expect(sheet(page, copy.auth.signIn.genTitle)).toBeVisible();
  const url = new URL(page.url());
  expect([url.searchParams.get("sheet"), url.searchParams.get("reason")]).toEqual([
    "signin",
    "general",
  ]);
  const votes = await page.evaluate(
    (pollId) =>
      window.__dropMocks!.log.filter((entry) => entry.path === `/polls/${pollId}/votes`).length,
    POLL_IDS.poll,
  );
  expect(votes).toBe(0);
});
