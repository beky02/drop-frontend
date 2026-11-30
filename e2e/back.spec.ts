import { codeOf } from "./codes";
import type { Page, TestInfo } from "@playwright/test";
import type {} from "../apps/miniapp/src/lib/mocks";
import { FIXTURE_IDS, OWN_PHONE } from "../packages/api/src/mocks/fixtures";
import { liveStory } from "../packages/live/src/testing/index";
import { expect, test } from "./fixtures";
import { fakeLive, scopeFor, useLiveScope } from "./live";
import { MESSAGES, presetLocale } from "./routes";

// F40 (the owner's bug, 29 Nov 2026): Back goes where the user came from. Every row of the spec's table, walked by
// clicks in the app (en): a page reached inside this visit goes back to it; a page opened first goes to its
// fallback; a join never leaves its sheet behind. The links are found by where they go, the back controls by name.

const copy = MESSAGES.en;
const LIVE = FIXTURE_IDS.galaxy;

/** The mock user signed in, the room's socket answering with the joined user's room (so its bar draws). */
async function start(page: Page, request: Parameters<typeof fakeLive>[0], testInfo: TestInfo) {
  await presetLocale(page, "en");
  const scope = scopeFor(testInfo);
  await useLiveScope(page, scope);
  const live = fakeLive(request, scope);
  await live.reset();
  const story = liveStory({ dropId: LIVE, startedAtMs: Date.now() - 2_200_000 });
  await live.reply(LIVE, [story.snapshot(3412, 2200), story.you(3412, 2200)]);
}

const path = (page: Page) => new URL(page.url()).pathname;
/** Waits for the page at `pathname` (the export's trailing slash included). */
const at = (page: Page, pathname: string) => expect.poll(() => path(page)).toBe(pathname);
/** The first link to `prefix` on the page (a card, a row, a bar button). */
const linkTo = (page: Page, prefix: string) => page.locator(`a[href^="${prefix}"]:visible`).first();

async function go(page: Page, prefix: string, lands: string) {
  await linkTo(page, prefix).click();
  await at(page, lands);
}

async function back(page: Page, name: string = copy.common.back) {
  await page.getByRole("link", { name, exact: true }).first().click();
}

test.describe("Back goes where you came from (F40)", () => {
  test.beforeEach(async ({ page, request }, testInfo) => {
    await start(page, request, testInfo);
  });

  // [from, its path, the link to follow, where it lands, the back control's name]
  const ROWS: [string, string, string, string, string?][] = [
    ["Drops → Detail", "/drops/", "/drop/?", "/drop/", copy.dropDetail.back],
    ["Home → Notifications (the bell)", "/", "/me/notifications/", "/me/notifications/"],
    ["Home → Live room", "/", "/drop/live/", "/drop/live/"],
    ["Winners → Result", "/winners/", "/drop/result/", "/drop/result/"],
    ["Winners → Bid log", "/winners/", "/drop/bids/", "/drop/bids/"],
    ["Winners → Fairness", "/winners/", "/fairness/", "/fairness/"],
    ["Me → Transactions", "/me/", "/me/transactions/", "/me/transactions/"],
    ["Me → Claim", "/me/", "/claim/", "/claim/"],
    ["Me → Practice", "/me/", "/practice/", "/practice/"],
    // Right before F40 too.
    ["My drops → Live room", "/me/drops/", "/drop/live/", "/drop/live/"],
    ["Me → How it works", "/me/", "/how-it-works/", "/how-it-works/"],
    ["Me → My drops", "/me/", "/me/drops/", "/me/drops/"],
  ];
  for (const [name, from, link, lands, control] of ROWS) {
    test(`${name} → Back → ${from}`, async ({ page }) => {
      await page.goto(from);
      await at(page, from);
      await go(page, link, lands);
      await back(page, control);
      await at(page, from);
    });
  }

  test("Detail → Live room → Back → Detail; Detail → Help → Back → Detail", async ({ page }) => {
    await page.goto(`/drop/?code=${codeOf(LIVE)}`);
    await at(page, "/drop/");
    await go(page, "/drop/live/", "/drop/live/");
    await back(page);
    await at(page, "/drop/");
    await go(page, "/help/", "/help/");
    await back(page);
    await at(page, "/drop/");
    expect(new URL(page.url()).search).toContain(codeOf(LIVE)); // by its code (F41)
  });

  test("Home → story → Close → Home", async ({ page }) => {
    await page.goto("/");
    await at(page, "/");
    await go(page, "/story/", "/story/");
    await page.getByRole("button", { name: copy.common.close, exact: true }).click();
    await at(page, "/");
  });

  test("two steps in, two Backs out: each lands on the page before it, never a loop (Me → Practice → Quiz)", async ({
    page,
  }) => {
    await page.goto("/me/");
    await go(page, "/practice/", "/practice/");
    await go(page, "/practice/quiz/", "/practice/quiz/");
    await back(page);
    await at(page, "/practice/");
    await back(page);
    await at(page, "/me/");
  });
});

test.describe("opened first: Back goes to the page's fallback, in its place (F40)", () => {
  test.beforeEach(async ({ page, request }, testInfo) => {
    await start(page, request, testInfo);
  });

  const FALLBACKS: [string, string, string, string?][] = [
    ["Detail", `/drop/?code=${codeOf(FIXTURE_IDS.lgTv)}`, "/", copy.dropDetail.back],
    ["the live room", `/drop/live/?code=${codeOf(LIVE)}`, "/me/drops/"],
    ["Help", "/help/", "/me/"],
    ["Result", `/drop/result/?code=${codeOf(FIXTURE_IDS.lost)}`, "/me/drops/"],
    ["Transactions", "/me/transactions/", "/me/wallet/"],
  ];
  for (const [name, url, fallback, control] of FALLBACKS) {
    test(`${name} opened first → Back → ${fallback}`, async ({ page }) => {
      await page.goto(url);
      await at(page, new URL(url, "http://x").pathname);
      await back(page, control);
      await at(page, fallback);
      // In the page's place: the browser's own back doesn't return to the page opened first.
      expect(await page.evaluate(() => window.history.length)).toBeLessThanOrEqual(2);
    });
  }

  test("a reload: the pages before it don't count (Drops → Detail, reload → Back → Home)", async ({
    page,
  }) => {
    await page.goto("/drops/");
    await go(page, "/drop/?", "/drop/");
    await page.reload();
    await at(page, "/drop/");
    await back(page, copy.dropDetail.back);
    await at(page, "/");
  });
});

test("after a join, Back from You're in lands on Detail without the join sheet (F40)", async ({
  page,
  request,
}, testInfo) => {
  await start(page, request, testInfo);
  await page.goto(`/drop/?code=${codeOf(FIXTURE_IDS.lgTv)}`);
  await at(page, "/drop/");
  // The bar's "Join · ETB 10" (its price on the button, rule 7).
  await page
    .getByRole("button", { name: new RegExp(`^${copy.dropDetail.join.split("{")[0]!.trim()}`) })
    .first()
    .click();
  const sheet = page.getByRole("dialog");
  await expect(sheet).toBeVisible();
  expect(new URL(page.url()).searchParams.get("sheet")).toBe("join");
  await sheet.getByRole("button", { name: /ETB/ }).last().click();
  await at(page, "/drop/joined/");
  await page.goBack();
  await at(page, "/drop/");
  expect(new URL(page.url()).searchParams.get("sheet")).toBeNull();
  // Detail drawn again (its product's heading), and still no sheet over it (review Q4).
  await expect(page.getByRole("heading", { level: 1 })).toContainText("LG");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("after a live join, the room's Back lands on Detail without the join sheet (F40; review Q4)", async ({
  page,
  request,
}, testInfo) => {
  await start(page, request, testInfo);
  await page.goto("/drops/");
  await at(page, "/drops/");
  // Not in the live drop yet: the mock forgets the sample user's registration before Detail reads it.
  await page.waitForFunction(() => window.__dropMocks?.ready === true);
  await page.evaluate((drop) => {
    delete window.__dropMocks!.db.myDrops[drop];
  }, LIVE);
  await page.locator('a[href^="/drop/?"]').filter({ hasText: "Galaxy" }).first().click();
  await at(page, "/drop/");
  await page
    .getByRole("button", { name: new RegExp(`^${copy.dropDetail.joinLive.split("{")[0]!.trim()}`) })
    .first()
    .click();
  const sheet = page.getByRole("dialog");
  await expect(sheet).toBeVisible();
  await sheet.getByRole("button", { name: /ETB/ }).last().click();
  await at(page, "/drop/live/");
  await back(page);
  await at(page, "/drop/");
  expect(new URL(page.url()).searchParams.get("sheet")).toBeNull();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Galaxy");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("signed out, a link to the room, sign in: one Back goes to the room's fallback, not through the sign-in pages (review Q1)", async ({
  page,
  request,
}, testInfo) => {
  await presetLocale(page, "en", { signedOut: true });
  const scope = scopeFor(testInfo);
  await useLiveScope(page, scope);
  const live = fakeLive(request, scope);
  await live.reset();
  const story = liveStory({ dropId: LIVE, startedAtMs: Date.now() - 2_200_000 });
  await live.reply(LIVE, [story.snapshot(3412, 2200), story.you(3412, 2200)]);
  await page.goto(`/drop/live/?code=${codeOf(LIVE)}`);
  await at(page, "/welcome/");
  await page.getByRole("link", { name: copy.auth.phone }).click();
  await page.getByRole("textbox", { name: copy.auth.phLabel }).fill(OWN_PHONE.slice(4));
  await page.getByRole("button", { name: copy.auth.send }).click();
  // A3 drawn before the code is typed (a flake under load otherwise, as F12a found in the auth e2e).
  await at(page, "/login/code/");
  await expect(page.getByRole("textbox")).toBeVisible();
  await page.getByRole("textbox").fill("123456"); // the sample user's number: signed in
  await at(page, "/drop/live/");
  await back(page);
  await at(page, "/me/drops/");
});
