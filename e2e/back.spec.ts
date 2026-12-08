import { bridgeIs } from "./auth";
import { addisNoon } from "./clock";
import { codeOf } from "./codes";
import type { Page, TestInfo } from "@playwright/test";
import type {} from "../apps/miniapp/src/lib/mocks";
import { FIXTURE_IDS, OWN_PHONE } from "../packages/api/src/mocks/fixtures";
import { liveStory } from "../packages/live/src/testing/index";
import { expect, test } from "./fixtures";
import { fakeLive, scopeFor, useLiveScope } from "./live";
import { MESSAGES, presetLocale } from "./routes";
import { holdRequests } from "./welcome";
import { SHEET_ON_HOME, codeField, sendCode } from "./auth";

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
    // Without a Telegram chat link Detail keeps its support row, whose Help link this follows (F90 plan D5): the mock's
    // placeholder link would show the Telegram card instead, held until it's cleared.
    const held = await holdRequests(page, "/config");
    await page.goto(`/drop/?code=${codeOf(LIVE)}`);
    await held.held();
    await page.waitForFunction(() => window.__dropMocks?.ready === true);
    await page.evaluate(() => {
      window.__dropMocks!.db.config.support.chatUrl = null;
    });
    await held.release();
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
    // The story's link is the guest Home's links row since V3 (F77: the stories row is gone).
    await bridgeIs(page, "outside");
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

test("a double-tapped Pay: You're in once, one registration; Back lands on Detail without the sheet (F66a, QA2)", async ({
  page,
  request,
}, testInfo) => {
  await start(page, request, testInfo);
  // A card's Join link: the sheet on its own entry, as the QA opened it.
  await page.goto(`/drop/?code=${codeOf(FIXTURE_IDS.lgTv)}&sheet=join`);
  const sheet = page.getByRole("dialog");
  await expect(sheet).toBeVisible();
  const pay = sheet.getByRole("button", { name: /ETB/ }).last();
  await expect(pay).toBeEnabled();
  await pay.hover(); // the sheet has slid up: the spot is where Pay stays (review Q1)
  const box = (await pay.boundingBox())!;
  const joins = () =>
    page.evaluate(
      () =>
        window.__dropMocks!.log.filter((entry) => entry.op === "POST /drops/{dropId}/registrations")
          .length,
    );
  // Two touches at the same spot, as a finger's double tap (~150 ms apart): the second lands on whatever is there then —
  // the busy sheet, or You're in's way on, disabled for the rest of the double tap's window (F66a, QA2).
  await pay.click();
  await page.waitForTimeout(150);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await at(page, "/drop/joined/");
  expect(await joins()).toBe(1);
  await page.goBack();
  await at(page, "/drop/");
  expect(new URL(page.url()).searchParams.get("sheet")).toBeNull();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("after a live join, the room's Back lands on Detail without the join sheet (F40; review Q4)", async ({
  page,
  request,
}, testInfo) => {
  await start(page, request, testInfo);
  // Not in the live drop yet: the mock forgets the sample user's registration before their own /me/drops is first
  // read ("joined" comes from it since B31; F64), held until then.
  const held = await holdRequests(page, "/me/drops");
  await page.goto("/drops/");
  await at(page, "/drops/");
  await page.waitForFunction(() => window.__dropMocks?.ready === true);
  await held.held();
  await page.evaluate((drop) => {
    delete window.__dropMocks!.db.myDrops[drop];
  }, LIVE);
  await held.release();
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

test("signed out, a link to the room, sign in: one Back goes to the room's fallback, not through the sign-in sheet (review Q1; F79)", async ({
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
  // The sign-in sheet over Home (F79), the code step drawn before the code is typed (a flake under load otherwise).
  await expect(page).toHaveURL(SHEET_ON_HOME);
  await sendCode(page, "en", OWN_PHONE.slice(4));
  await codeField(page).fill("123456"); // the sample user's number: signed in
  await at(page, "/drop/live/");
  await back(page);
  await at(page, "/me/drops/");
});

// F58 (the owner, 3 Dec 2026: "Yes, close the sheet"): phone Back with a sheet open on Detail closes the sheet and
// stays on Detail; Back again leaves Detail. Every way in ends as Detail without the sheet, then the sheet on top.
test.describe("phone Back closes Detail's sheets (F58)", () => {
  test.beforeEach(async ({ page, request }, testInfo) => {
    // Noon Addis (F96): the mock TV drop starts "tonight", so after ~19:30 it fell past midnight and phone /drops/ had
    // no Join card. Time still runs from there.
    await page.clock.install({ time: addisNoon() });
    await start(page, request, testInfo);
  });

  const sheetParam = (page: Page) => new URL(page.url()).searchParams.get("sheet");

  /** Back with the sheet open: Detail without it, drawn, and no sheet over it. */
  async function backClosesTheSheet(page: Page) {
    await page.goBack();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await at(page, "/drop/");
    expect(sheetParam(page)).toBeNull();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }

  test("a card's Join → the join sheet → Back closes it, on Detail → Back → Drops", async ({
    page,
  }) => {
    await page.goto("/drops/");
    await at(page, "/drops/");
    await page.locator('a[href*="sheet=join"]:visible').first().click();
    await at(page, "/drop/");
    await expect(page.getByRole("dialog")).toBeVisible();
    expect(sheetParam(page)).toBe("join");
    await backClosesTheSheet(page);
    await page.goBack();
    await at(page, "/drops/");
  });

  for (const [name, opener] of [
    [
      "the join sheet (the bar's Join)",
      (page: Page) =>
        page
          .getByRole("button", {
            name: new RegExp(`^${copy.dropDetail.join.split("{")[0]!.trim()}`),
          })
          .first(),
    ],
    [
      "bid prices",
      (page: Page) => page.getByRole("button", { name: new RegExp(copy.dropMore.seePrices) }),
    ],
    [
      "share",
      (page: Page) => page.getByRole("button", { name: copy.dropDetail.share, exact: true }),
    ],
  ] as const) {
    test(`Detail's own button opens ${name}: Back closes it, on Detail; Back again leaves Detail`, async ({
      page,
    }) => {
      await page.goto("/drops/");
      await at(page, "/drops/");
      await page
        .locator(`a[href^="/drop/?code=${codeOf(FIXTURE_IDS.lgTv)}"]:visible`)
        .first()
        .click();
      await at(page, "/drop/");
      await opener(page).click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await backClosesTheSheet(page);
      await page.goBack();
      await at(page, "/drops/");
    });
  }

  test("closed with ✕, the sheet leaves no entry behind: one Back leaves Detail", async ({
    page,
  }) => {
    await page.goto("/drops/");
    await at(page, "/drops/");
    await page
      .locator(`a[href^="/drop/?code=${codeOf(FIXTURE_IDS.lgTv)}"]:visible`)
      .first()
      .click();
    await at(page, "/drop/");
    await page.getByRole("button", { name: new RegExp(copy.dropMore.seePrices) }).click();
    const sheet = page.getByRole("dialog");
    await expect(sheet).toBeVisible();
    await sheet.getByRole("button", { name: copy.common.close }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(sheetParam(page)).toBeNull();
    await page.goBack();
    await at(page, "/drops/");
  });

  test("Forward after Back opens the sheet again; Back closes it again (no second Detail)", async ({
    page,
  }) => {
    await page.goto("/drops/");
    await at(page, "/drops/");
    await page.locator('a[href*="sheet=join"]:visible').first().click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await backClosesTheSheet(page);
    await page.goForward();
    await expect(page.getByRole("dialog")).toBeVisible();
    await backClosesTheSheet(page);
    await page.goBack();
    await at(page, "/drops/");
  });
});

// F58 scope 6 (the owner, 3 Dec 2026: "Yes, the drop page"): after a join, You're in hands over to the waiting room in
// its place, so Back from the waiting room (phone Back and its own control agree) lands on Detail without the sheet.
for (const [how, goBack] of [
  ["phone Back", (page: Page) => page.goBack()],
  ["the waiting room's own Back", (page: Page) => back(page)],
] as const) {
  test(`join → You're in → Go to waiting room → ${how} → Detail without the sheet (F58 scope 6)`, async ({
    page,
    request,
  }, testInfo) => {
    await start(page, request, testInfo);
    await page.goto("/drops/");
    await at(page, "/drops/");
    await page
      .locator(`a[href^="/drop/?code=${codeOf(FIXTURE_IDS.lgTv)}"]:visible`)
      .first()
      .click();
    await at(page, "/drop/");
    await page
      .getByRole("button", { name: new RegExp(`^${copy.dropDetail.join.split("{")[0]!.trim()}`) })
      .first()
      .click();
    const sheet = page.getByRole("dialog");
    await expect(sheet).toBeVisible();
    await sheet.getByRole("button", { name: /ETB/ }).last().click();
    await at(page, "/drop/joined/");
    // The link once a double tap's window has passed (disabled until then, F66a): the locator waits for it.
    await page.getByRole("link", { name: copy.join.joined.toWaiting }).click();
    await at(page, "/drop/wait/");
    await goBack(page);
    await at(page, "/drop/");
    expect(new URL(page.url()).searchParams.get("sheet")).toBeNull();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("LG");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    // One more Back leaves Detail for where it was opened from.
    await page.goBack();
    await at(page, "/drops/");
  });
}

// F58 review Q6/S5: the ways in that rest on Next's own history handling.
test.describe("phone Back and a sheet: a link opened first, a reload (F58)", () => {
  test.beforeEach(async ({ page, request }, testInfo) => {
    await page.clock.install({ time: addisNoon() }); // noon Addis, as above (F96)
    await start(page, request, testInfo);
  });

  test("a link opened first with the sheet: Back closes it on Detail; Detail's own Back then goes to its fallback", async ({
    page,
  }) => {
    await page.goto(`/drop/?code=${codeOf(FIXTURE_IDS.lgTv)}&sheet=join`);
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.goBack();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await at(page, "/drop/");
    expect(new URL(page.url()).searchParams.get("sheet")).toBeNull();
    await back(page, copy.dropDetail.back);
    await at(page, "/");
  });

  test("a reload on the sheet's entry keeps one Detail under it: Back closes it, Back again leaves Detail", async ({
    page,
  }) => {
    await page.goto("/drops/");
    await at(page, "/drops/");
    await page.locator('a[href*="sheet=join"]:visible').first().click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.reload();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.goBack();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await at(page, "/drop/");
    await page.goBack();
    await at(page, "/drops/");
  });
});
