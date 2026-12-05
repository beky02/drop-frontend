// F75: the live drop's API calls at 10,000 players (the owner, 4 Dec 2026: "what if we have 10k user who are joining the
// live bidding"). Every read a phone makes at a shared moment is made by every player in the same second, so the live
// flows have budgets of their own: no read when the drop goes live, none per live event, one private read per player
// at the close (after the room's random delay) plus "How it was won"'s public one, and an ended drop read once. The
// browser mock logs every request (`__dropMocks.log`, one row each, by operation); the socket is the fake live server.
// The 4 Dec staging run these budgets come from: docs/tasks/F75/staging-run-2026-12-04.txt.
import type { Page } from "@playwright/test";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { SAMPLE_PHASES } from "../packages/live/src/testing/index";
import { codeOf } from "./codes";
import { expect, test } from "./fixtures";
import { scopeFor, useLiveScope } from "./live";
import { AT, LIVE_DROP, openRoom } from "./live-room";
import { presetLocale } from "./routes";
import { WAIT_DROP, openWait, youBefore } from "./wait-room";

/** A journey's calls: how many of each operation (`GET /wallet`…). */
type Counts = Record<string, number>;

/**
 * Each journey's budget, at most this many calls per operation (an operation not named: none). Before F75 (main
 * d13eb4e2) in the comments.
 */
const BUDGETS: Record<string, Counts> = {
  // Before F75: the drop (marked stale by `started`), /wallet and /drops/{id}/me (the room's mount).
  "1-start": {},
  // Before F75: none either (a lifecycle event marks the drop stale, read by nobody here; a `you` stands in for REST).
  "2-events": {},
  // Before F75: + the drop (marked stale by `closed`); at once, not after the room's delay.
  "3-close": { "GET /drops/{dropId}/result": 1, "GET /drops/{dropId}/bids": 1 },
  // Before F75: the result again (its 30 s lifetime).
  "4-result-again": {},
  // Before F75: the result again (a second key: the log read it without the token).
  "4-bid-log": { "GET /drops/{dropId}/bids": 1, "GET /drops/{dropId}/me": 1 },
  // Before F75: the result again (its 30 s lifetime).
  "5-reopened": {},
};

/** The mock's log length: the mark a journey counts from. */
async function mark(page: Page) {
  await page.waitForFunction(() => window.__dropMocks?.ready === true);
  return page.evaluate(() => window.__dropMocks!.log.length);
}

/** No API call for `quietMs`: the journey's calls are all in. */
async function settle(page: Page, quietMs = 1_500, maxMs = 20_000) {
  const start = Date.now();
  let length = await mark(page);
  let since = Date.now();
  while (Date.now() - start < maxMs) {
    await page.waitForTimeout(250);
    const now = await mark(page);
    if (now !== length) {
      length = now;
      since = Date.now();
    } else if (Date.now() - since >= quietMs) return;
  }
  throw new Error(`the page made API calls for ${maxMs} ms without a ${quietMs} ms pause`);
}

/** The calls since `from`, by operation; `only` keeps the operations it matches. */
async function countsSince(page: Page, from: number, only?: RegExp): Promise<Counts> {
  const ops = await page.evaluate(
    (from) => window.__dropMocks!.log.slice(from).map((entry) => entry.op),
    from,
  );
  const counts: Counts = {};
  for (const op of ops) if (!only || only.test(op)) counts[op] = (counts[op] ?? 0) + 1;
  return Object.fromEntries(Object.entries(counts).sort(([a], [b]) => a.localeCompare(b)));
}

/** Logs the journey's counts (report.md's table) and holds them to its budget, per operation. */
function withinBudget(journey: string, counts: Counts) {
  console.log(`API-CALLS ${journey} ${JSON.stringify(counts)}`);
  const allowed = BUDGETS[journey]!;
  const over = Object.entries(counts).filter(([op, n]) => n > (allowed[op] ?? 0));
  expect(over, `${journey}: over budget`).toEqual([]);
}

const bar = (page: Page) => page.locator("button[data-state]");
const BY_CODE = (path: string) => new RegExp(`${path}/\\?code=DR-[0-9A-Z]{5}$`);

/** The room as users see it: the mock's server, after the close, has the drop's result (one server in production). */
async function serverClosesWith(
  page: Page,
  drop: string,
  { seq, winner }: { seq: number; winner: string },
) {
  await page.evaluate(
    ({ drop, lost, seq, winner }) => {
      const db = window.__dropMocks!.db;
      const now = new Date().toISOString();
      // The lost fixture's shape, with what the `closed` this test sends says (review C5).
      db.results[drop] = {
        ...db.results[lost]!,
        dropId: drop,
        code: db.drops[drop]!.code,
        winnerHandle: winner,
        winningBid: { seq, handle: winner, acceptedAt: now },
        totalBids: seq,
        closedAt: now,
        endedAt: now,
      };
      db.drops[drop]!.status = "AWARDED";
    },
    { drop, lost: FIXTURE_IDS.lost, seq, winner },
  );
}

/**
 * Leaves the result by its "See next drops" (client-side, to Drops), stays `stayMs`, and comes back by the browser's
 * Back. Returns the mark the return counts from.
 */
async function leaveAndComeBack(page: Page, stayMs: number) {
  await page.locator('main a[href="/drops/"]').first().click();
  await expect(page).toHaveURL(/\/drops\/$/);
  await page.waitForTimeout(stayMs);
  await settle(page);
  const from = await mark(page);
  await page.goBack();
  await expect(page).toHaveURL(/\/drop\/result\//);
  await expect(page.locator("[data-outcome]")).not.toHaveText("");
  return from;
}

test.describe("the live drop's API calls at 10,000 players (F75)", () => {
  test("(1) the start: the waiting room's socket carries the drop into the room, nothing read", async ({
    page,
    request,
  }, testInfo) => {
    const { story, live } = await openWait(page, request, testInfo, "en", {
      startInMs: 3_000,
      messages: (s) => [s.scheduled(-3), youBefore(s, -3)],
    });
    await expect(page.locator("[data-waiting]")).toBeVisible();
    // A later `sub` would get the started drop, as the server would send it (none is expected: the socket carries over).
    await live.reply(WAIT_DROP, [
      story.snapshot(0, 1, {
        registeredCount: 2140,
        deadlineAt: story.at(SAMPLE_PHASES[0].resetS),
      }),
      youBefore(story, 1),
    ]);
    await settle(page);
    const from = await mark(page);
    await live.push(story.started());
    await expect(page).toHaveURL(BY_CODE("/drop/live"));
    await expect(page.locator("[data-digits]")).toBeVisible();
    await expect(bar(page)).toBeVisible();
    await settle(page);
    withinBudget("1-start", await countsSince(page, from));
  });

  test("(2) 10 events in the room: no read", async ({ page, request }, testInfo) => {
    const { story, live } = await openRoom(page, request, testInfo, "en", {
      messages: (s) => [s.snapshot(3411, AT), s.you(3411, AT)],
    });
    await expect(bar(page)).toBeVisible();
    await settle(page);
    const from = await mark(page);
    let seq = 3411;
    const others = ["Meron_19", "Abel_7", "Sara_22", "Meron_19", "Abel_7", "Sara_22"];
    for (const [i, handle] of others.entries()) {
      seq += 1;
      await live.push(story.bid(seq, AT + 1 + i, { handle }));
    }
    const next = story.phaseAt(AT + 7).phaseIndex + 1;
    await live.push(
      story.phaseSoon(seq, AT + 7, next),
      story.paused(seq, AT + 8),
      story.resumed(seq, AT + 9, 1_000, AT + 9 + 120),
      story.you(seq, AT + 9, { isLeader: false }),
    );
    // The room has applied them all: the last `you` says someone else leads.
    await expect(bar(page)).toHaveAttribute("data-state", "back");
    await settle(page);
    withinBudget("2-events", await countsSince(page, from));
  });

  test("(3) the close: the room shows Ended for its delay, then the result's one read (and How it was won's); (5) reopened: none", async ({
    page,
    request,
  }, testInfo) => {
    test.setTimeout(90_000);
    // The room's delay fixed for this test (mock builds only; every other test runs with none, e2e/fixtures.ts).
    const DELAY_MS = 3_000;
    await page.addInitScript(
      (ms) => window.sessionStorage.setItem("drop.mocks.closeDelayMs", String(ms)),
      DELAY_MS,
    );
    const { story, live } = await openRoom(page, request, testInfo, "en", {
      messages: (s) => [s.snapshot(3412, AT), s.you(3412, AT, { isLeader: false })],
    });
    await expect(bar(page)).toBeVisible();
    await settle(page);
    await serverClosesWith(page, LIVE_DROP, { seq: 3412, winner: "Meron_19" });
    const from = await mark(page);
    const closedAt = Date.now();
    await live.push(story.closed(3412, AT + 1, "Meron_19"));
    // The room's own end first, never a blank page, and it stays for its delay: nothing read meanwhile.
    await expect(bar(page)).toHaveAttribute("data-state", "ended");
    await page.waitForTimeout(Math.max(0, closedAt + DELAY_MS - 800 - Date.now()));
    await expect(page).toHaveURL(BY_CODE("/drop/live"));
    expect(await countsSince(page, from)).toEqual({});
    await expect(page).toHaveURL(BY_CODE("/drop/result"), { timeout: 10_000 });
    await expect(page.locator("[data-outcome]")).not.toHaveText("");
    await settle(page);
    withinBudget("3-close", await countsSince(page, from));

    // (5) The closed drop reopened past the result's old 30 s lifetime: everything kept for the session.
    const back = await leaveAndComeBack(page, 31_000);
    await settle(page);
    withinBudget("5-reopened", await countsSince(page, back));
  });

  test("(4) a result visited twice (≤ 3 reads in all), and its bid log reads no result", async ({
    page,
  }, testInfo) => {
    test.setTimeout(90_000);
    await presetLocale(page, "en");
    await page.addInitScript(() => window.sessionStorage.setItem("drop.mocks.demo", "off"));
    await useLiveScope(page, scopeFor(testInfo));
    await page.goto(`/drop/result/?code=${codeOf(FIXTURE_IDS.lost)}`);
    await expect(page.locator("[data-outcome]")).not.toHaveText("");
    await settle(page);
    // The first visit's drop reads (the page's cold start reads the session and /config besides).
    const first = await countsSince(page, 0, /^GET \/drops\//);
    console.log(`API-CALLS 4-result-first ${JSON.stringify(first)}`);
    expect(Object.values(first).reduce((sum, n) => sum + n, 0)).toBeLessThanOrEqual(3);

    const back = await leaveAndComeBack(page, 31_000);
    await settle(page);
    withinBudget("4-result-again", await countsSince(page, back));

    const log = await mark(page);
    await page.locator('a[href*="/drop/bids/"]').first().click();
    await expect(page).toHaveURL(/\/drop\/bids\//);
    await settle(page);
    withinBudget("4-bid-log", await countsSince(page, log));
  });
});
