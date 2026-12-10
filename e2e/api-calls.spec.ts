// F57: the call budget per journey — how many API calls each journey makes, by endpoint, in a mock build. Every read
// goes to the server only when its answer may have changed (F57's refresh policy, docs/tasks/F57/plan.md): no data yet
// or past its lifetime, the app's own write, the server's word (a live snapshot or end), the contract (the bell), or a
// known wait. A journey fails when an endpoint is called more often than its budget, or the total is over. The counts
// before F57 (main) and after are in docs/tasks/F57/report.md. The browser mock logs every request (`__dropMocks.log`,
// one row each, by operation); the socket is the fake live server.
import { devices, type Page } from "@playwright/test";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { liveStory } from "../packages/live/src/testing/index";
import { bridgeIs } from "./auth";
import { codeOf } from "./codes";
import { expect, test } from "./fixtures";
import { fakeLive, scopeFor, useLiveScope } from "./live";
import { AT, LEADING_YOU, LIVE_DROP, alignMock, openRoom } from "./live-room";
import { MESSAGES, presetLocale } from "./routes";
import { youBefore } from "./wait-room";

const copy = MESSAGES.en;
const { lgTv } = FIXTURE_IDS;

/** A journey's calls: how many of each operation (`GET /wallet`…), and the total. */
type Counts = Record<string, number>;

/**
 * Each journey's budget: at most this many calls per operation (an operation not named: none), and in total. The
 * counts after F57's lifetimes, with no slack beyond what a journey's own timing can move.
 */
/**
 * A read that falls due by time alone during a slow run (its lifetime passed since the journey's reads were made) is
 * allowed on top of the budget: the wallet after 10 s, the drop lists and My drops after 30 s (the plan's table).
 */
type Due = { afterMs: number; ops: Counts };

const BUDGETS: Record<string, { total: number; ops: Counts; due?: Due[] }> = {
  // A cold start reads what Home shows, once each (main: the same 9; the session's sign-in and the cards' socket). F81:
  // 10, the current poll (token-less, with the lists).
  "a-cold-home": {
    total: 10,
    ops: {
      "GET /config": 1,
      "GET /drops": 2,
      "GET /me": 1,
      "GET /me/drops": 1,
      "GET /polls/current": 1,
      "GET /wallet": 1,
      "GET /winners": 1,
      "POST /auth/telebirr": 1,
      "POST /live/ticket": 1,
    },
  },
  // F81: 5, the current poll.
  "a-cold-home-signed-out": {
    total: 5,
    ops: { "GET /config": 1, "GET /drops": 2, "GET /polls/current": 1, "GET /winners": 1 },
  },
  // Before F57: 9. The tabs reuse Home's reads within their lifetimes; Winners' pages are their own key (F57 plan D10);
  // Home's cards' socket comes back with a ticket (the live client's own rule).
  // F81: back on Home past the poll's 30 s, its read.
  "b-tabs": {
    total: 2,
    ops: { "GET /winners": 1, "POST /live/ticket": 1 },
    due: [
      { afterMs: 30_000, ops: { "GET /polls/current": 1 } },
      { afterMs: 60_000, ops: { "GET /drops": 2 } },
    ],
  },
  // Before F57: 20; F57: 15; F57b: 14 (by-code seeds the drop); F64: 16 ("joined" from the user's own /me/drops:
  // Detail's cold open reads it, and the join read it again); F57c: 9 (the join's answer and the socket's you stand in:
  // nothing re-read on Detail, You're in or the waiting room; My drops marked stale for its next reader). F90: 10, Coming
  // up next's upcoming list (token-less, Home's own cache when it is fresh).
  "c-join": {
    total: 10,
    ops: {
      "GET /config": 1,
      "GET /drops": 1,
      "GET /drops/by-code/{code}": 1,
      "GET /me": 2,
      "GET /me/drops": 1,
      "GET /wallet": 1,
      "POST /auth/telebirr": 1,
      "POST /drops/{dropId}/registrations": 1,
      "POST /live/ticket": 1,
    },
  },
  // F57c AC 1, the owner's "a join ≤ 2": after Detail has loaded, the POST and `/me` (the join marked it:
  // `onboarding.dropJoined`; You're in's SMS line and the handle read it).
  "c-join-after-detail": {
    total: 2,
    ops: { "GET /me": 1, "POST /drops/{dropId}/registrations": 1 },
  },
  // Before F57: 12. Each bid's `you` stands in for re-reading (the owner's yes, F57 plan D13): the bids themselves.
  "d-room-3-bids": { total: 3, ops: { "POST /drops/{dropId}/bids": 3 } },
  // Before F57: 5; F57: 3; F57b: 1 (a ticket: the test left the cards' `sub` unanswered, so the client replaced the
  // socket in the hidden 20 s; F66b D1). Under 30 s away nothing is read and the socket stays: 0 (F66b, F57d).
  // F81: a slow run past the poll's 30 s reads it on the return.
  "e-hidden-home": {
    total: 0,
    ops: {},
    due: [{ afterMs: 30_000, ops: { "GET /polls/current": 1 } }],
  },
  // Past 30 s away: only what is past its lifetime (the bell's /me; F81: the poll's 30 s), and a new socket's ticket.
  "e2-hidden-40-home": {
    total: 3,
    ops: { "GET /me": 1, "GET /polls/current": 1, "POST /live/ticket": 1 },
    due: [{ afterMs: 60_000, ops: { "GET /drops": 2 } }],
  },
  // Before F57: 5. The socket stayed open (closed only after 30 s hidden) and owns the room's state.
  "e-hidden-room": { total: 0, ops: {} },
  // Before F57: 3. A new socket needs a ticket; the snapshot's `you` stands in for the reads.
  "f-socket-cut": { total: 1, ops: { "POST /live/ticket": 1 } },
  // Before F57b: the PATCH and /me read again. Its answer, the saved preferences, is written into /me.
  "g-settings-switch": { total: 1, ops: { "PATCH /me/preferences": 1 } },
  // A cold start on Detail by its code: the drop is read once, by its code (it seeds `/drops/{id}`, F57b), without the
  // token (B31's shared answer); "joined" from the user's own active drops (F64: the key Home's Your drops reads). F90: 8,
  // Coming up next's upcoming list (token-less, Home's own cache when it is fresh).
  "h-detail-by-code": {
    total: 8,
    ops: {
      "GET /config": 1,
      "GET /drops": 1,
      "GET /drops/by-code/{code}": 1,
      "GET /me": 1,
      "GET /me/drops": 1,
      "GET /wallet": 1,
      "POST /auth/telebirr": 1,
      "POST /live/ticket": 1,
    },
  },
  // Before F57b: a read every 30 s while open. The owner: "On open only".
  "i-claim-open": { total: 0, ops: {} },
  // Before F64: the bell's /me every 60 s. B31: the bell is read on a return and after the user's own actions only.
  "j-idle-tab": { total: 0, ops: {} },
  // F92 AC7: a cold start on the Drops tab reads Home's two shared lists once each (no paged or per-type read), "joined"
  // from the user's own /me/drops, the winners for Just ended, the shell's account and the cards' socket.
  "o-drops-cold": {
    total: 9,
    ops: {
      "GET /config": 1,
      "GET /drops": 2,
      "GET /me": 1,
      "GET /me/drops": 1,
      "GET /wallet": 1,
      "GET /winners": 1,
      "POST /auth/telebirr": 1,
      "POST /live/ticket": 1,
    },
  },
  // Signed out: the public reads alone (no /me/drops, no socket: a guest's cards follow nothing).
  "o-drops-cold-signed-out": {
    total: 4,
    ops: { "GET /config": 1, "GET /drops": 2, "GET /winners": 1 },
  },
  // The Kits chip from the URL: no Just ended, so no /winners.
  "o-drops-kits": {
    total: 8,
    ops: {
      "GET /config": 1,
      "GET /drops": 2,
      "GET /me": 1,
      "GET /me/drops": 1,
      "GET /wallet": 1,
      "POST /auth/telebirr": 1,
      "POST /live/ticket": 1,
    },
  },
  // F108 AC3: the desktop bell's panel reads the inbox when it opens (once), never `/me` (the count is the bar's); opened
  // again within the inbox's 2 min, nothing.
  "p-bell-panel-open": { total: 1, ops: { "GET /me/notifications": 1 } },
  "p-bell-panel-reopen": { total: 0, ops: {} },
};

/** Where the log is now: a journey counts from here. */
async function mark(page: Page) {
  await page.waitForFunction(() => window.__dropMocks?.ready === true);
  return page.evaluate(() => window.__dropMocks!.log.length);
}

/** How long the page must make no API call to count as settled. */
const QUIET_MS = 1_500;

/**
 * The page has settled: no API call for `quietMs` (the log's length unchanged). Returns when its last call was made
 * (at least `quietMs` ago). A page that never goes quiet within `maxMs` fails the journey: a count over part of its
 * activity would prove nothing.
 */
async function settle(page: Page, quietMs = QUIET_MS, maxMs = 20_000): Promise<number> {
  const start = Date.now();
  let length = await mark(page);
  let since = Date.now();
  while (Date.now() - start < maxMs) {
    await page.waitForTimeout(250);
    const now = await mark(page);
    if (now !== length) {
      length = now;
      since = Date.now();
    } else if (Date.now() - since >= quietMs) return since;
  }
  throw new Error(`the page made API calls for ${maxMs} ms without a ${quietMs} ms pause`);
}

/** The calls since `from`, by operation. */
async function countsSince(page: Page, from: number): Promise<Counts> {
  const ops = await page.evaluate(
    (from) => window.__dropMocks!.log.slice(from).map((entry) => entry.op),
    from,
  );
  const counts: Counts = {};
  for (const op of ops) counts[op] = (counts[op] ?? 0) + 1;
  return Object.fromEntries(Object.entries(counts).sort(([a], [b]) => a.localeCompare(b)));
}

/**
 * Logs the journey's counts (the report's table) and holds them to its budget. `readsAt`: when the reads the journey
 * relies on were made (its starting point's last call), for the reads that fall due by time (`Due`).
 */
function withinBudget(journey: string, counts: Counts, readsAt?: number) {
  const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
  console.log(`API-CALLS ${journey} ${JSON.stringify({ total, ...counts })}`);
  const budget = BUDGETS[journey];
  if (!budget || process.env.API_CALLS_RECORD === "1") return;
  const allowed: Counts = { ...budget.ops };
  let allowedTotal = budget.total;
  const elapsed = readsAt === undefined ? 0 : Date.now() - readsAt;
  for (const due of budget.due ?? []) {
    if (elapsed < due.afterMs) continue;
    for (const [op, n] of Object.entries(due.ops)) {
      allowed[op] = (allowed[op] ?? 0) + n;
      allowedTotal += n;
    }
  }
  const over = Object.entries(counts).filter(([op, n]) => n > (allowed[op] ?? 0));
  expect(over, `${journey}: over budget per endpoint (${elapsed} ms since its reads)`).toEqual([]);
  expect(total, `${journey}: total`).toBeLessThanOrEqual(allowedTotal);
}

/**
 * The page hidden or visible as the live client and TanStack read it: `document.visibilityState` and its event, which
 * bubbles to `window` as the browser's does (TanStack's focus manager listens there).
 */
async function setHidden(page: Page, hidden: boolean) {
  await page.evaluate((hidden) => {
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => (hidden ? "hidden" : "visible"),
    });
    Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden });
    document.dispatchEvent(new Event("visibilitychange", { bubbles: true }));
  }, hidden);
}

/** As users see it: no demo panel (F06e); this test's own fake live server. */
async function asUser(page: Page, testInfo: Parameters<typeof scopeFor>[0]) {
  await presetLocale(page, "en");
  await page.addInitScript(() => window.sessionStorage.setItem("drop.mocks.demo", "off"));
  await useLiveScope(page, scopeFor(testInfo));
}

/** Home has loaded for a signed-in user: the AppHeader's wallet chip with its amount. */
const homeShown = (page: Page) =>
  expect(
    page.getByRole("link", { name: new RegExp(`^${copy.common.nav.wallet} ETB`) }),
  ).toBeVisible();

const nav = (page: Page, label: string) =>
  page
    .getByRole("navigation", { name: copy.common.navLabel })
    .getByRole("link", { name: label, exact: true });

const bar = (page: Page) => page.locator("button[data-state]");

test.describe("the call budget per journey (F57)", () => {
  test("(a) cold start → Home, signed in", async ({ page, request }, testInfo) => {
    await asUser(page, testInfo);
    await fakeLive(request, scopeFor(testInfo)).reset();
    await page.goto("/");
    await homeShown(page);
    await settle(page);
    withinBudget("a-cold-home", await countsSince(page, 0));
  });

  test("(a) cold start → Home, signed out", async ({ page, request }, testInfo) => {
    await asUser(page, testInfo);
    await bridgeIs(page, "outside");
    await fakeLive(request, scopeFor(testInfo)).reset();
    await page.goto("/");
    // V3's guest Home: its own header with Sign in (F77 D6), and the bottom nav as every tab (F84).
    await expect(page.getByRole("link", { name: copy.home.signIn, exact: true })).toBeVisible();
    await settle(page);
    withinBudget("a-cold-home-signed-out", await countsSince(page, 0));
  });

  test("(b) Home → Drops → Winners → Me → Home by the tab bar", async ({
    page,
    request,
  }, testInfo) => {
    await asUser(page, testInfo);
    await fakeLive(request, scopeFor(testInfo)).reset();
    await page.goto("/");
    await homeShown(page);
    const readsAt = await settle(page);
    const from = await mark(page);
    for (const [label, path] of [
      [copy.common.navDrops, /\/drops\/$/],
      [copy.common.navWinners, /\/winners\/$/],
      [copy.common.navMe, /\/me\/$/],
      [copy.common.navHome, /\/$/],
    ] as const) {
      await nav(page, label).click();
      await expect(page).toHaveURL(path);
      await settle(page, 1_000);
    }
    withinBudget("b-tabs", await countsSince(page, from), readsAt);
  });

  test("(c) Detail → join → You're in → waiting room", async ({ page, request }, testInfo) => {
    await asUser(page, testInfo);
    const live = fakeLive(request, scopeFor(testInfo));
    await live.reset();
    await page.goto(`/drop/?code=${codeOf(lgTv)}`);
    const join = page.getByRole("button", {
      name: copy.dropDetail.join.replace("{entry}", "ETB 10"),
    });
    await expect(join).toBeVisible();
    // The joined room's socket as the server answers it before the start: the scheduled snapshot, then `you`.
    const startAt = await page.evaluate(
      (id) => Date.parse(window.__dropMocks!.db.drops[id]!.startAt),
      lgTv,
    );
    const story = liveStory({ dropId: lgTv, startedAtMs: startAt });
    const atS = -Math.round((startAt - Date.now()) / 1000);
    await live.reply(lgTv, [story.scheduled(atS), youBefore(story, atS)]);
    await settle(page);
    const detailLoaded = await mark(page);
    await join.click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: copy.join.sheet.pay.replace("{entry}", "ETB 10") })
      .click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(copy.join.joined.title);
    await settle(page, 1_000);
    await page.getByRole("link", { name: copy.join.joined.toWaiting }).click();
    await expect(page).toHaveURL(/\/drop\/wait\/\?code=/);
    await settle(page);
    withinBudget("c-join", await countsSince(page, 0));
    // F57c AC 1: after Detail has loaded, the POST and at most one other call.
    withinBudget("c-join-after-detail", await countsSince(page, detailLoaded));
  });

  test("(d) the live room, 3 bids answered", async ({ page, request }, testInfo) => {
    test.setTimeout(60_000);
    // C5's room: bid 5 next at ETB 10, Meron_19 leading; the mock agrees (bids 1–4 used).
    const { story, live } = await openRoom(page, request, testInfo, "en", {
      messages: (s) => [
        s.snapshot(3411, AT),
        s.you(3411, AT, { bidsUsed: 4, spentSantim: 2800, nextBidNumber: 5, nextFeeSantim: 1000 }),
      ],
    });
    await alignMock(page, { bidsUsed: 4 });
    await expect(bar(page)).toHaveAttribute("data-state", "back");
    await settle(page);
    const from = await mark(page);
    const ladder = [200, 300, 500, 800, 1000, 1500, 2000, 2500, 3000, 4000];
    let spent = 2800;
    let seq = 3411;
    for (const n of [5, 6, 7]) {
      // A person's tap, not the same instant the outbid line drew.
      await page.waitForTimeout(500);
      await bar(page).click();
      await expect
        .poll(() =>
          page.evaluate(() =>
            window
              .__dropMocks!.log.filter((entry) => entry.op === "POST /drops/{dropId}/bids")
              .map((entry) => entry.status),
          ),
        )
        .toHaveLength(n - 4);
      // The server's own messages for the bid, as soon as its 201 is out (within the app's ~1 s wait for the `you`).
      spent += ladder[n - 1]!;
      const at = (Date.now() - story.startedAtMs) / 1000;
      seq += 1; // the user's (even)
      await live.push(
        story.bid(seq, at),
        story.you(seq, at, {
          ...LEADING_YOU,
          bidsUsed: n,
          spentSantim: spent,
          nextBidNumber: n + 1,
          nextFeeSantim: ladder[n]!,
        }),
      );
      await expect(
        page
          .getByRole("status")
          .filter({ hasText: `#${n}` })
          .first(),
      ).toBeVisible();
      await expect(bar(page)).toHaveAttribute("data-state", "leading");
      // Meron_19 bids back: the mock and the socket agree, his bid in the mock's feed too, so the mock's next 201 has
      // the socket's next seq (review Q4).
      seq += 1;
      await page.evaluate(
        ({ drop, seq }) => {
          const db = window.__dropMocks!.db;
          db.leaders[drop] = "Meron_19";
          const feed = db.bids[drop]!;
          feed.push({ ...feed.at(-1)!, seq, handle: "Meron_19" });
        },
        { drop: LIVE_DROP, seq },
      );
      await live.push(
        story.bid(seq, at + 1, { handle: "Meron_19" }),
        story.you(seq, at + 1, {
          isLeader: false,
          bidsUsed: n,
          spentSantim: spent,
          nextBidNumber: n + 1,
          nextFeeSantim: ladder[n]!,
        }),
      );
      await expect(bar(page)).toHaveAttribute("data-state", "back");
    }
    await settle(page);
    withinBudget("d-room-3-bids", await countsSince(page, from));
  });

  test("(e) hidden 20 s and back, on Home", async ({ page, request }, testInfo) => {
    test.setTimeout(60_000);
    await asUser(page, testInfo);
    const fake = fakeLive(request, scopeFor(testInfo));
    await fake.reset();
    // The cards' socket answered as drop-backend answers it: the mock's user is in the live drop (bids 1–4), so the room —
    // its snapshot and the user's `you` (review C3). A `sub` left unanswered is a socket the live client replaces after
    // 5 s, which the real server never leaves it (F66b D1).
    const story = liveStory({ dropId: FIXTURE_IDS.galaxy, startedAtMs: Date.now() - 2_200_000 });
    await fake.reply(FIXTURE_IDS.galaxy, [
      story.snapshot(3410, 2200),
      story.you(3410, 2200, { isLeader: false, bidsUsed: 4 }),
    ]);
    await page.goto("/");
    await homeShown(page);
    const readsAt = await settle(page);
    const from = await mark(page);
    await setHidden(page, true);
    await page.waitForTimeout(20_000);
    await setHidden(page, false);
    await settle(page);
    withinBudget("e-hidden-home", await countsSince(page, from), readsAt);
  });

  test("(e') hidden 40 s and back, on Home (F57b: past the return rule, only what is past its lifetime)", async ({
    page,
    request,
  }, testInfo) => {
    test.setTimeout(90_000);
    await asUser(page, testInfo);
    await fakeLive(request, scopeFor(testInfo)).reset();
    await page.goto("/");
    await homeShown(page);
    const readsAt = await settle(page);
    const from = await mark(page);
    await setHidden(page, true);
    await page.waitForTimeout(40_000);
    await setHidden(page, false);
    await settle(page);
    withinBudget("e2-hidden-40-home", await countsSince(page, from), readsAt);
  });

  test("(g) a settings switch on Me (F57b: the PATCH's answer is the saved preferences)", async ({
    page,
    request,
  }, testInfo) => {
    await asUser(page, testInfo);
    await fakeLive(request, scopeFor(testInfo)).reset();
    await page.goto("/me/");
    const alerts = page.getByRole("switch", { name: copy.me.alerts });
    await expect(alerts).toBeVisible();
    await settle(page);
    const from = await mark(page);
    const before = await alerts.getAttribute("aria-checked");
    await alerts.click();
    await expect(alerts).not.toHaveAttribute("aria-checked", before ?? "");
    await settle(page);
    withinBudget("g-settings-switch", await countsSince(page, from));
  });

  test("(h) Detail opened by its code, signed in (F57b: by-code seeds the drop's read)", async ({
    page,
    request,
  }, testInfo) => {
    await asUser(page, testInfo);
    await fakeLive(request, scopeFor(testInfo)).reset();
    await page.goto(`/drop/?code=${codeOf(lgTv)}`);
    await expect(
      page.getByRole("button", { name: copy.dropDetail.join.replace("{entry}", "ETB 10") }),
    ).toBeVisible();
    await settle(page);
    withinBudget("h-detail-by-code", await countsSince(page, 0));
  });

  test("(i) a claim page left open 35 s (F57b: no poll, the owner's 'On open only')", async ({
    page,
    request,
  }, testInfo) => {
    test.setTimeout(60_000);
    await asUser(page, testInfo);
    await fakeLive(request, scopeFor(testInfo)).reset();
    await page.goto(`/claim/?code=${codeOf(FIXTURE_IDS.won)}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await settle(page);
    const from = await mark(page);
    await page.waitForTimeout(35_000);
    withinBudget("i-claim-open", await countsSince(page, from));
  });

  // F64 AC 3: no read falls due by time alone on a visible tab page (no interval: B31's bell, the lists' lifetimes).
  for (const [tab, path] of [
    ["Home", "/"],
    ["Drops", "/drops/"],
    ["Winners", "/winners/"],
    ["Me", "/me/"],
  ] as const) {
    test(`(j) ${tab} left open 2 min while visible: no request (F64; B31: the bell without an interval)`, async ({
      page,
      request,
    }, testInfo) => {
      test.setTimeout(180_000);
      await asUser(page, testInfo);
      const fake = fakeLive(request, scopeFor(testInfo));
      await fake.reset();
      // The cards' socket answered as drop-backend answers it: the mock's user is in the live drop (bids 1–4), so the room
      // — its snapshot and the user's `you`, as (e) (F72, F12h review C1: never a lobby the server wouldn't send them). A
      // `sub` left unanswered is a socket the live client replaces (a ticket each time), which the real server never does.
      const story = liveStory({ dropId: FIXTURE_IDS.galaxy, startedAtMs: Date.now() - 2_200_000 });
      await fake.reply(FIXTURE_IDS.galaxy, [
        story.snapshot(3410, 2200),
        story.you(3410, 2200, { isLeader: false, bidsUsed: 4 }),
      ]);
      await page.goto(path);
      await homeShown(page); // the shell's wallet chip: signed in, its reads in
      await settle(page);
      const from = await mark(page);
      await page.waitForTimeout(120_000);
      withinBudget("j-idle-tab", await countsSince(page, from));
    });
  }

  test("(e) hidden 20 s and back, in the live room", async ({ page, request }, testInfo) => {
    test.setTimeout(60_000);
    await openRoom(page, request, testInfo, "en", {
      messages: (s) => [s.snapshot(3412, AT), s.you(3412, AT, LEADING_YOU)],
    });
    await expect(bar(page)).toHaveAttribute("data-state", "leading");
    await settle(page);
    const from = await mark(page);
    await setHidden(page, true);
    await page.waitForTimeout(20_000);
    await setHidden(page, false);
    await settle(page);
    withinBudget("e-hidden-room", await countsSince(page, from));
  });

  test("(f) the room's socket cut, then back", async ({ page, request }, testInfo) => {
    test.setTimeout(60_000);
    const { live } = await openRoom(page, request, testInfo, "en", {
      messages: (s) => [s.snapshot(3412, AT), s.you(3412, AT, LEADING_YOU)],
    });
    await expect(bar(page)).toHaveAttribute("data-state", "leading");
    await settle(page);
    const from = await mark(page);
    await live.drop();
    // Back: the client's second `sub` (a new ticket, a new socket), answered with the room's snapshot.
    await expect
      .poll(async () => (await live.state()).subs[LIVE_DROP], { timeout: 15_000 })
      .toBe(2);
    await expect(bar(page)).toHaveAttribute("data-state", "leading");
    await settle(page);
    withinBudget("f-socket-cut", await countsSince(page, from));
  });
});

// F75b: around the drop at 10,000 players (the 4 Dec staging run, docs/tasks/F75/staging-run-2026-12-04.txt). Every read
// the client makes is made by every player; these journeys hold each read to once per navigation, the private reads
// (`/me`, `/wallet`, `/me/drops`) to a user action, a return to the app or a missing number, and Home's live cards to no
// ticket for a drop already known to have ended.

/** The private reads: the user's own, never shared by the server. */
const PRIVATE_OPS = ["GET /me", "GET /me/drops", "GET /wallet"] as const;

/** A journey where every operation may be called at most once (the spec's "each read ≤ 1"). */
function eachAtMostOnce(journey: string, counts: Counts) {
  const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
  console.log(`API-CALLS ${journey} ${JSON.stringify({ total, ...counts })}`);
  if (process.env.API_CALLS_RECORD === "1") return;
  expect(
    Object.entries(counts).filter(([, n]) => n > 1),
    `${journey}: an operation called more than once`,
  ).toEqual([]);
}

/** The joined live drop's socket as drop-backend answers it for the mock's user (bids 1–4): the room and their `you`. */
async function joinedRoomOnSocket(fake: ReturnType<typeof fakeLive>) {
  const story = liveStory({ dropId: FIXTURE_IDS.galaxy, startedAtMs: Date.now() - AT * 1000 });
  await fake.reply(FIXTURE_IDS.galaxy, [
    story.snapshot(3411, AT),
    story.you(3411, AT, { bidsUsed: 4, spentSantim: 2800, nextBidNumber: 5, nextFeeSantim: 1000 }),
  ]);
  return story;
}

/** Your drops' card for the live drop: its link to the room. */
const yourLiveRow = (page: Page) => page.locator('a[href^="/drop/live/"]').first();

test.describe("the Drops tab's call budget (F92 AC7)", () => {
  test("(o) cold start on Drops, signed in", async ({ page, request }, testInfo) => {
    await asUser(page, testInfo);
    await fakeLive(request, scopeFor(testInfo)).reset();
    await page.goto("/drops/");
    await expect(page.getByRole("region", { name: copy.drops.liveNow })).toBeVisible();
    await settle(page);
    withinBudget("o-drops-cold", await countsSince(page, 0));
  });

  test("(o) cold start on Drops, signed out", async ({ page, request }, testInfo) => {
    await asUser(page, testInfo);
    await bridgeIs(page, "outside");
    await fakeLive(request, scopeFor(testInfo)).reset();
    await page.goto("/drops/");
    await expect(page.getByText(copy.drops.freeLookT)).toBeVisible();
    await settle(page);
    withinBudget("o-drops-cold-signed-out", await countsSince(page, 0));
  });

  test("(o) cold start on Drops with the Kits chip in the URL: no /winners", async ({
    page,
    request,
  }, testInfo) => {
    await asUser(page, testInfo);
    await fakeLive(request, scopeFor(testInfo)).reset();
    await page.goto("/drops/?type=kit");
    await expect(page.getByText(copy.drops.emptyKit)).toBeVisible();
    await settle(page);
    withinBudget("o-drops-kits", await countsSince(page, 0));
  });
});

test.describe("the call budget around the drop (F75b)", () => {
  test("(k) leave a room for the lists and come back: each read at most once", async ({
    page,
    request,
  }, testInfo) => {
    test.setTimeout(90_000);
    await asUser(page, testInfo);
    const fake = fakeLive(request, scopeFor(testInfo));
    await fake.reset();
    const story = await joinedRoomOnSocket(fake);
    await page.goto("/");
    await homeShown(page);
    await settle(page);
    await alignMock(page, { bidsUsed: 4 });
    await yourLiveRow(page).click();
    await expect(page).toHaveURL(/\/drop\/live\//);
    await expect(bar(page)).toHaveAttribute("data-state", "back");
    await settle(page);
    // One bid, answered by the server's own messages, as on staging (10 bids in the A20 before leaving it).
    await page.waitForTimeout(500);
    await bar(page).click();
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            window.__dropMocks!.log.filter((entry) => entry.op === "POST /drops/{dropId}/bids")
              .length,
        ),
      )
      .toBe(1);
    const at = (Date.now() - story.startedAtMs) / 1000;
    await fake.push(
      story.bid(3412, at),
      story.you(3412, at, { ...LEADING_YOU, bidsUsed: 5, spentSantim: 3800 }),
    );
    await expect(bar(page)).toHaveAttribute("data-state", "leading");
    // A notice arrived meanwhile (an outbid elsewhere): the bell's count moves on the next `/me`.
    await page.evaluate(() => {
      const notice = window.__dropMocks!.db.notifications.find((n) => n.readAt !== null);
      if (notice) notice.readAt = null;
    });
    await settle(page);
    const from = await mark(page);
    await page.getByRole("link", { name: copy.common.back }).click();
    await expect(page).toHaveURL(/:\d+\/$/);
    await homeShown(page);
    await settle(page, 1_000);
    await nav(page, copy.common.navDrops).click();
    await expect(page).toHaveURL(/\/drops\/$/);
    await settle(page, 1_000);
    await nav(page, copy.common.navHome).click();
    await expect(page).toHaveURL(/:\d+\/$/);
    await settle(page, 1_000);
    await yourLiveRow(page).click();
    await expect(page).toHaveURL(/\/drop\/live\//);
    await expect(bar(page)).toBeVisible();
    await settle(page);
    eachAtMostOnce("k-room-lists-room", await countsSince(page, from));
  });

  test("(l) Home just after a drop ended: no ticket and no sub for it", async ({
    page,
    request,
  }, testInfo) => {
    test.setTimeout(90_000);
    await asUser(page, testInfo);
    const fake = fakeLive(request, scopeFor(testInfo));
    await fake.reset();
    const story = await joinedRoomOnSocket(fake);
    await page.goto("/");
    await homeShown(page);
    await settle(page);
    await yourLiveRow(page).click();
    await expect(page).toHaveURL(/\/drop\/live\//);
    await expect(bar(page)).toBeVisible();
    // The drop closes: the server agrees from now on (its lists no longer show it live).
    await page.evaluate((drop) => {
      const db = window.__dropMocks!.db;
      db.drops[drop]!.status = "AWARDED";
    }, FIXTURE_IDS.galaxy);
    await fake.push(story.closed(3411, AT + 1, "Meron_19"));
    await expect(page).toHaveURL(/\/drop\/result\//);
    await settle(page);
    // The socket closes once nothing follows a drop (the live client's linger), as on staging (50 s later).
    await expect
      .poll(async () => (await fake.state()).connections.filter((c) => c.open).length, {
        timeout: 20_000,
      })
      .toBe(0);
    const subsBefore = (await fake.state()).subs[FIXTURE_IDS.galaxy] ?? 0;
    const from = await mark(page);
    // The result replaced the room: Back is Home.
    await page.getByRole("link", { name: copy.common.back }).click();
    await expect(page).toHaveURL(/:\d+\/$/);
    await homeShown(page);
    await settle(page);
    const counts = await countsSince(page, from);
    console.log(`API-CALLS l-home-ended ${JSON.stringify(counts)}`);
    expect(counts["POST /live/ticket"] ?? 0, "a ticket for a drop that ended").toBe(0);
    expect((await fake.state()).subs[FIXTURE_IDS.galaxy] ?? 0).toBe(subsBefore);
  });

  test("(m) Home → Drops → Home within a minute: no repeat read", async ({
    page,
    request,
  }, testInfo) => {
    await asUser(page, testInfo);
    const fake = fakeLive(request, scopeFor(testInfo));
    await fake.reset();
    await joinedRoomOnSocket(fake);
    await page.goto("/");
    await homeShown(page);
    await settle(page);
    const from = await mark(page);
    await nav(page, copy.common.navDrops).click();
    await expect(page).toHaveURL(/\/drops\/$/);
    await settle(page, 1_000);
    await nav(page, copy.common.navHome).click();
    await expect(page).toHaveURL(/:\d+\/$/);
    await settle(page);
    const counts = await countsSince(page, from);
    console.log(`API-CALLS m-home-drops-home ${JSON.stringify(counts)}`);
    expect(
      Object.entries(counts).filter(([op]) => op.startsWith("GET ")),
      "a read again within a minute",
    ).toEqual([]);
  });

  test("(n) a long session: no private read without an action or a return", async ({
    page,
    request,
  }, testInfo) => {
    test.setTimeout(90_000);
    await page.clock.install({ time: Date.now() });
    await page.clock.resume();
    await asUser(page, testInfo);
    await fakeLive(request, scopeFor(testInfo)).reset();
    // The live drop's deadline an hour away: the jump below passes no deadline (a passed one reads My drops once, by
    // F30d's rule: the row's state is unknown then, a missing number).
    await page.addInitScript(() => {
      const away = () => {
        const drop = window.__dropMocks?.db.drops;
        if (!drop) return void setTimeout(away, 5);
        for (const row of Object.values(drop)) {
          if (row.status === "LIVE")
            row.deadlineAt = new Date(Date.now() + 3_600_000).toISOString();
        }
      };
      away();
    });
    await page.goto("/");
    await homeShown(page);
    await settle(page);
    const from = await mark(page);
    // Past every private read's lifetime (My drops 2 min; `/me` and the wallet 5 min), with no write and no return.
    await page.clock.fastForward("06:00");
    for (const [label, path] of [
      [copy.common.navDrops, /\/drops\/$/],
      [copy.common.navMe, /\/me\/$/],
      [copy.common.navHome, /:\d+\/$/],
    ] as const) {
      await nav(page, label).click();
      await expect(page).toHaveURL(path);
      await settle(page, 1_000);
    }
    const counts = await countsSince(page, from);
    console.log(`API-CALLS n-long-session ${JSON.stringify(counts)}`);
    expect(
      PRIVATE_OPS.filter((op) => (counts[op] ?? 0) > 0),
      "a private read without an action or a return",
    ).toEqual([]);
  });
});

test.describe("the desktop bell's panel (F108 AC3)", () => {
  test.use({
    userAgent: devices["Desktop Chrome"].userAgent,
    viewport: { width: 1440, height: 900 },
    screen: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    isMobile: false,
    hasTouch: false,
  });

  test("(p) no inbox read before the panel opens; one on opening; none on opening again within its lifetime", async ({
    page,
    request,
  }, testInfo) => {
    await asUser(page, testInfo);
    await fakeLive(request, scopeFor(testInfo)).reset();
    await page.goto("/");
    const bell = page
      .locator("header[data-desktop-bar]")
      .getByRole("link", { name: new RegExp(`^${copy.notifications.title}`) });
    await expect(bell).toBeVisible();
    await settle(page);
    // A cold signed-in Home on desktop: the bell's count from `/me`, no inbox read.
    expect(await countsSince(page, 0)).not.toHaveProperty(["GET /me/notifications"]);
    const panel = page.getByRole("dialog", { name: copy.notifications.title });
    let from = await mark(page);
    await bell.click();
    await expect(panel.getByRole("listitem").first()).toBeVisible();
    await settle(page);
    withinBudget("p-bell-panel-open", await countsSince(page, from));
    await page.keyboard.press("Escape");
    await expect(panel).toHaveCount(0);
    from = await mark(page);
    await bell.click();
    await expect(panel.getByRole("listitem").first()).toBeVisible();
    await settle(page);
    withinBudget("p-bell-panel-reopen", await countsSince(page, from));
  });
});
