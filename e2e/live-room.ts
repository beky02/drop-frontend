import { expect, type APIRequestContext, type Page, type TestInfo } from "@playwright/test";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import type { DropMessage } from "../packages/live/src/drop-state";
import { LIVE_TIMING } from "../packages/live/src/client";
import { liveStory, type LiveStory } from "../packages/live/src/testing/index";
import type { BidRow, Error as ChannelError } from "../packages/live/src/ws-types";
import { fakeLive, scopeFor, useLiveScope } from "./live";
import { MESSAGES, presetLocale, type Locale } from "./routes";
import { holdRequests } from "./welcome";

// The live room (F06a) in a mock build: how screens (e2e/screens.spec.ts), axe (e2e/a11y.spec.ts) and the room's
// own spec reach each state — the plan's Screens and states table. The REST side is the browser mock (Selam_42 in the
// Galaxy A17); the socket is the fake live server, set up per test with `reply` and moved with `push`.

export const LIVE_STATES = [
  "c1-not-yet",
  "c4-leading",
  "c5-outbid",
  "c6-phase",
  "c7-final",
  "c8-ended",
  "c9a-topup",
  "c9a-final",
  "c9b-all-used",
  "c9c-daily",
  "c9c-monthly",
  "c10-reconnecting",
  "c11-near-limit",
  "spectator",
  "paused",
  "syncing",
  "loading",
  "offline",
  // F05g: the socket's own answers (contract 0.6.0).
  "paused-snapshot",
  "not-found-socket",
  "replaced",
  // F06b: the bid.
  "c1-sheet",
  "c2-sending",
  "c3-accepted",
  "c8-too-late",
  "free-bid",
  "on-break",
  "fee-changed",
  "bid-unknown",
  // F06d: "Use free bids first?"
  "free-ask",
  "free-ask-no",
  "c1-free",
] as const;
export type LiveState = (typeof LIVE_STATES)[number];

export const LIVE_DROP = FIXTURE_IDS.galaxy;
/** 2,200 s in: phase 3 "Hot", 0:52 on the clock (the stories' room). */
const AT = 2200;
/** 2,750 s in: phase 4 "Final". */
const FINAL_AT = 2750;

/** C1's feed: other people's bids only (the stories' even seqs are the user's). */
// Oldest first (as the server sends them): the newest row, the last, is the leader's.
const othersOnly = (rows: BidRow[]) =>
  rows.map((row, i) => ({
    ...row,
    handle: ["Meron_19", "Abel_77", "Hana_8"][(rows.length - 1 - i) % 3]!,
  }));

export interface LiveRoom {
  story: LiveStory;
  live: ReturnType<typeof fakeLive>;
}

/**
 * The frames' user pays for their bids: the stories' Selam_42 holds 2 free bids, which F06b's button names instead
 * ("Bid · free bid", its own state).
 */
const paying = (messages: (DropMessage | ChannelError)[]) =>
  messages.map((message) => (message.type === "you" ? { ...message, freeTokens: 0 } : message));

/** The room as the user opens it: the fake live server answers every `sub` of the drop with `messages(story)`. */
export async function openRoom(
  page: Page,
  request: APIRequestContext,
  testInfo: TestInfo,
  locale: Locale,
  {
    at = AT,
    messages,
    before,
    tokens = false,
  }: {
    at?: number;
    messages?: (story: LiveStory) => (DropMessage | ChannelError)[];
    before?: (live: ReturnType<typeof fakeLive>) => Promise<void>;
    /** Keep the stories' 2 free bids (F06b's free-bid state); otherwise the user pays. */
    tokens?: boolean;
  } = {},
): Promise<LiveRoom> {
  await presetLocale(page, locale);
  // The room as users see it: without the mock build's demo panel (F06e, e2e/live-demo.spec.ts has its own).
  await page.addInitScript(() => window.sessionStorage.setItem("drop.mocks.demo", "off"));
  const scope = scopeFor(testInfo);
  await useLiveScope(page, scope);
  const live = fakeLive(request, scope);
  await live.reset();
  const story = liveStory({ dropId: LIVE_DROP, startedAtMs: Date.now() - at * 1000 });
  if (messages) {
    const sent = messages(story);
    await live.reply(LIVE_DROP, tokens ? sent : paying(sent));
  }
  await before?.(live);
  await page.goto(`/drop/live/?id=${LIVE_DROP}`);
  return { story, live };
}

/**
 * The browser mock as the room's server state has it (one server in production): the user's bids in the Galaxy A17,
 * their free bids, Meron_19 leading, and the next bid's seq after the room's 3411.
 */
async function alignMock(
  page: Page,
  { bidsUsed, freeTokens }: { bidsUsed: number; freeTokens: number },
) {
  await page.waitForFunction(() => window.__dropMocks?.ready === true);
  await page.evaluate(
    ({ drop, bidsUsed, freeTokens }) => {
      const db = window.__dropMocks!.db;
      db.me.freeTokens = freeTokens;
      db.myDrops[drop]!.bidsUsed = bidsUsed;
      db.leaders[drop] = "Meron_19";
      db.bids[drop] = [];
      db.drops[drop]!.bidCount = 3411;
    },
    { drop: LIVE_DROP, bidsUsed, freeTokens },
  );
}

/** C5's room (bid 5 at ETB 10, Meron_19 leading) with the mock aligned to it. */
async function c5Room(
  room: (options: Parameters<typeof openRoom>[4]) => Promise<LiveRoom>,
  page: Page,
  { tokens = false }: { tokens?: boolean } = {},
) {
  const opened = await room({
    tokens,
    messages: (s) => [
      s.snapshot(3411, AT),
      s.you(3411, AT, { bidsUsed: 4, spentSantim: 2800, nextBidNumber: 5, nextFeeSantim: 1000 }),
    ],
  });
  await alignMock(page, { bidsUsed: 4, freeTokens: tokens ? 2 : 0 });
  await button(page, "back");
  return opened;
}

const toast = (page: Page, text: RegExp) =>
  expect(page.locator(".bottom-full[role='status']")).toContainText(text);

const button = (page: Page, state: string) =>
  expect(page.locator(`button[data-state="${state}"]`)).toBeVisible();
const status = (page: Page, value: string) =>
  expect(page.locator(`[data-status="${value}"]`)).toBeVisible();

export async function reachLiveState(
  page: Page,
  request: APIRequestContext,
  testInfo: TestInfo,
  locale: Locale,
  state: LiveState,
): Promise<LiveRoom | null> {
  const room = (options: Parameters<typeof openRoom>[4]) =>
    openRoom(page, request, testInfo, locale, options);
  switch (state) {
    case "c1-not-yet": {
      const opened = await room({
        messages: (s) => {
          const snapshot = s.snapshot(3411, AT);
          return [
            { ...snapshot, recentBids: othersOnly(snapshot.recentBids), leaderHandle: "Meron_19" },
            s.you(3411, AT, {
              bidsUsed: 0,
              spentSantim: 1000,
              nextBidNumber: 1,
              nextFeeSantim: 200,
            }),
          ];
        },
      });
      await button(page, "ready");
      await status(page, "notYet");
      return opened;
    }
    case "c4-leading":
    case "c5-outbid":
    case "c6-phase":
    case "c10-reconnecting": {
      const opened = await room({
        messages: (s) => [
          s.snapshot(3412, AT),
          s.you(3412, AT, {
            isLeader: true,
            bidsUsed: 5,
            spentSantim: 3800,
            nextBidNumber: 6,
            nextFeeSantim: 1500,
          }),
        ],
      });
      await button(page, "leading");
      if (state === "c4-leading") return opened;
      if (state === "c10-reconnecting") {
        await opened.live.silence();
        await button(page, "off");
        await expect(page.getByRole("status").filter({ hasText: /\S/ }).first()).toBeVisible();
        return opened;
      }
      const { story, live } = opened;
      // Meron_19 outbids the user now; their `you` follows.
      const bidAt = (Date.now() - story.startedAtMs) / 1000;
      await live.push(
        story.bid(3413, bidAt),
        story.you(3413, bidAt, {
          bidsUsed: 5,
          spentSantim: 3800,
          nextBidNumber: 6,
          nextFeeSantim: 1500,
          freeTokens: 0, // the frames' user pays (see `paying`)
        }),
      );
      await button(page, "back");
      await status(page, "outbid");
      if (state === "c5-outbid") return opened;
      // 60 s before the final phase (contract `phase.soon`).
      const now = (Date.now() - story.startedAtMs) / 1000;
      await live.push({ ...story.phaseSoon(3413, now, 3), at: story.at(now + 60) });
      const banner = page.locator('[role="alert"].bg-phase-3');
      await expect(banner).toBeVisible();
      // It slides in: check it where it comes to rest (axe read it mid-fade as low contrast).
      await banner.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
      return opened;
    }
    case "c7-final": {
      const opened = await room({
        at: FINAL_AT,
        messages: (s) => [
          s.snapshot(3412, FINAL_AT, { deadlineAt: s.at(FINAL_AT + 8) }),
          s.you(3412, FINAL_AT),
        ],
      });
      await expect(page.locator('[data-look="final"]')).toBeVisible();
      return opened;
    }
    case "c8-ended": {
      const opened = await room({
        messages: (s) => [s.snapshot(3412, AT, { deadlineAt: s.at(AT - 1) }), s.you(3412, AT)],
      });
      await button(page, "ended");
      await status(page, "ended");
      return opened;
    }
    case "c9a-topup":
    case "c9a-final": {
      const at = state === "c9a-final" ? FINAL_AT : AT;
      const opened = await room({
        at,
        // The clock within the phase's reset (30 s in the final phase, 60 s in "Hot").
        messages: (s) => [
          s.snapshot(3411, at, { deadlineAt: s.at(at + (at === FINAL_AT ? 24 : 52)) }),
          s.you(3411, at, { balanceSantim: 400, freeTokens: 0 }),
        ],
      });
      await button(page, "topup");
      await status(page, "topup");
      if (state === "c9a-final") {
        // Phase 4 reached: locked, no amount, the paused line (design-spec §8.6).
        await expect(page.getByText(MESSAGES[locale].live.finalTopupPaused)).toBeVisible();
        await expect(page.locator('button[data-state="topup"]')).toHaveAttribute(
          "aria-disabled",
          "true",
        );
      }
      return opened;
    }
    case "c9b-all-used": {
      const opened = await room({
        messages: (s) => [
          s.snapshot(3411, AT),
          s.you(3411, AT, {
            bidsUsed: 10,
            nextBidNumber: null,
            nextFeeSantim: null,
            spentSantim: 16800,
          }),
        ],
      });
      await button(page, "allused");
      return opened;
    }
    case "c9c-daily":
    case "c9c-monthly": {
      const over =
        state === "c9c-daily" ? { todaySpentSantim: 29_500 } : { monthSpentSantim: 199_500 };
      const opened = await room({
        messages: (s) => [s.snapshot(3411, AT), s.you(3411, AT, { ...over, freeTokens: 0 })],
      });
      await button(page, state === "c9c-daily" ? "daily" : "monthly");
      return opened;
    }
    case "c11-near-limit": {
      const opened = await room({
        messages: (s) => [s.snapshot(3411, AT), s.you(3411, AT, { todaySpentSantim: 24_600 })],
      });
      await expect(page.locator('[data-today="near"]')).toBeVisible();
      return opened;
    }
    case "spectator": {
      const opened = await room({
        messages: (s) => {
          // A spectator has no bids of their own: the feed is other people's.
          const snapshot = s.snapshot(3412, AT, { isRegistered: false });
          return [
            { ...snapshot, recentBids: othersOnly(snapshot.recentBids), leaderHandle: "Meron_19" },
            s.you(3412, AT, { isRegistered: false, bidsUsed: 0, isLeader: false }),
          ];
        },
      });
      await expect(page.locator('[data-look="live"]')).toBeVisible();
      await expect(page.locator("button[data-state]")).toHaveCount(0);
      return opened;
    }
    case "paused": {
      const opened = await room({
        messages: (s) => [
          s.snapshot(3412, AT, { status: "PAUSED" }),
          s.paused(3412, AT),
          s.you(3412, AT),
        ],
      });
      await button(page, "paused");
      await status(page, "paused");
      return opened;
    }
    case "syncing": {
      await holdRequests(page, `/drops/${LIVE_DROP}/me`);
      const opened = await room({ messages: (s) => [s.snapshot(3411, AT)] });
      await button(page, "syncing");
      return opened;
    }
    case "loading": {
      const opened = await room({});
      await expect(page.locator('[aria-busy="true"]').first()).toBeVisible();
      return opened;
    }
    case "offline": {
      const opened = await room({ before: (live) => live.refuse(60_000) });
      await expect(
        page.getByRole("heading", { name: MESSAGES[locale].states.offTitle }),
      ).toBeVisible({ timeout: 15_000 });
      return opened;
    }
    case "paused-snapshot": {
      // Paused 15 s before the snapshot with 0:52 left, and no `paused` event: the snapshot's `pausedAt` (R4).
      const opened = await room({
        messages: (s) => [
          s.snapshot(3412, AT, {
            status: "PAUSED",
            deadlineAt: s.at(AT + 37),
            pausedAt: s.at(AT - 15),
          }),
          s.you(3412, AT),
        ],
      });
      await button(page, "paused");
      await expect(page.locator("[data-digits]")).toHaveText("0:52");
      return opened;
    }
    case "not-found-socket": {
      const opened = await room({
        messages: (s) => [
          { type: "error", code: "NOT_FOUND", dropId: LIVE_DROP, serverTime: s.at(AT) },
        ],
      });
      await expect(
        page.getByRole("heading", { name: MESSAGES[locale].detail.notFound }),
      ).toBeVisible();
      return opened;
    }
    case "replaced": {
      const opened = await room({ messages: (s) => [s.snapshot(3412, AT), s.you(3412, AT)] });
      await expect(page.getByRole("list")).toBeVisible(); // the room, live
      await opened.live.drop(4409);
      await expect(
        page.getByRole("heading", { name: MESSAGES[locale].common.errorTitle }),
      ).toBeVisible();
      return opened;
    }
    case "c1-sheet": {
      const opened = await reachLiveState(page, request, testInfo, locale, "c1-not-yet");
      await alignMock(page, { bidsUsed: 0, freeTokens: 0 });
      await page.locator('button[data-state="ready"]').click();
      await expect(
        page.getByRole("dialog", { name: MESSAGES[locale].live.sheetTitle }),
      ).toBeVisible();
      return opened;
    }
    case "free-ask": {
      // C5 with the stories' 2 free bids: a later bid, so the ask alone (F06d D1).
      const opened = await c5Room(room, page, { tokens: true });
      await page.locator('button[data-state="back"]').click();
      await expect(
        page.getByRole("dialog", { name: MESSAGES[locale].live.freeAskTitle }),
      ).toBeVisible();
      return opened;
    }
    case "free-ask-no": {
      // After No on a later bid: the ask closed, the bar's button shows the fee, the free bids kept (F06d D1).
      const opened = await reachLiveState(page, request, testInfo, locale, "free-ask");
      const sheet = page.getByRole("dialog", { name: MESSAGES[locale].live.freeAskTitle });
      await page.waitForTimeout(600); // the ask answers nothing for its first 500 ms (review L4)
      await sheet.getByRole("button", { name: MESSAGES[locale].live.freeAskNo }).click();
      await expect(sheet).toBeHidden();
      await button(page, "back");
      return opened;
    }
    case "c1-free": {
      // A first bid with 2 free bids: the ask, Yes, then C1 with the free bid's button (F06d AC 2).
      const opened = await room({
        tokens: true,
        messages: (s) => {
          const snapshot = s.snapshot(3411, AT);
          return [
            { ...snapshot, recentBids: othersOnly(snapshot.recentBids), leaderHandle: "Meron_19" },
            s.you(3411, AT, {
              bidsUsed: 0,
              spentSantim: 1000,
              nextBidNumber: 1,
              nextFeeSantim: 200,
            }),
          ];
        },
      });
      await alignMock(page, { bidsUsed: 0, freeTokens: 2 });
      await page.locator('button[data-state="ready"]').click();
      const sheet = page.getByRole("dialog", { name: MESSAGES[locale].live.freeAskTitle });
      await page.waitForTimeout(600); // the ask answers nothing for its first 500 ms (review L4)
      await sheet.getByRole("button", { name: MESSAGES[locale].live.freeAskYes }).click();
      await expect(
        page.getByRole("dialog", { name: MESSAGES[locale].live.sheetTitle }),
      ).toBeVisible();
      return opened;
    }
    case "c2-sending": {
      await holdRequests(page, `/drops/${LIVE_DROP}/bids`);
      const opened = await c5Room(room, page);
      await page.locator('button[data-state="back"]').click();
      await button(page, "sending");
      return opened;
    }
    case "c3-accepted": {
      const opened = await c5Room(room, page);
      await page.locator('button[data-state="back"]').click();
      await toast(page, /#5/);
      // The user's own `you` after their bid: the state is the server's, not the 201's (rule 2).
      const { story, live } = opened;
      const bidAt = (Date.now() - story.startedAtMs) / 1000;
      await live.push(
        story.bid(3412, bidAt),
        story.you(3412, bidAt, {
          isLeader: true,
          bidsUsed: 5,
          spentSantim: 3800,
          nextBidNumber: 6,
          nextFeeSantim: 1500,
          freeTokens: 0,
        }),
      );
      await button(page, "leading");
      await status(page, "leading");
      return opened;
    }
    case "c8-too-late": {
      const opened = await c5Room(room, page);
      await page.evaluate(() => window.__dropMocks!.use("bid:TOO_LATE", { once: true }));
      await page.locator('button[data-state="back"]').click();
      await button(page, "ended");
      await toast(page, /0\.4/);
      return opened;
    }
    case "free-bid":
      return c5Room(room, page, { tokens: true });
    case "on-break": {
      const opened = await c5Room(room, page);
      await page.evaluate(() => window.__dropMocks!.use("bid:ON_BREAK", { once: true }));
      await page.locator('button[data-state="back"]').click();
      await expect(
        page.getByRole("heading", { name: MESSAGES[locale].states.breakTitle }),
      ).toBeVisible();
      return opened;
    }
    case "fee-changed": {
      const opened = await c5Room(room, page);
      await page.evaluate(() => window.__dropMocks!.use("bid:FEE_CHANGED", { once: true }));
      await page.locator('button[data-state="back"]').click();
      await toast(page, new RegExp(MESSAGES[locale].live.feeChanged.slice(0, 6)));
      // Why the fee changed: the user's bid 5 from another device; the server's next `you` has bid 6's price.
      const { story, live } = opened;
      const bidAt = (Date.now() - story.startedAtMs) / 1000;
      await live.push(
        story.bid(3412, bidAt),
        story.bid(3413, bidAt + 1),
        story.you(3413, bidAt + 1, {
          bidsUsed: 5,
          spentSantim: 3800,
          nextBidNumber: 6,
          nextFeeSantim: 1500,
          freeTokens: 0,
        }),
      );
      await expect(page.locator('button[data-state="back"]')).toContainText("15");
      return opened;
    }
    case "bid-unknown": {
      const opened = await c5Room(room, page);
      // No answer to the tap nor to its resend.
      await page.evaluate(() => {
        window.__dropMocks!.use("bid:NETWORK", { once: true });
        window.__dropMocks!.use("bid:NETWORK", { once: true });
      });
      await page.locator('button[data-state="back"]').click();
      await toast(page, new RegExp(MESSAGES[locale].live.unknownTitle.slice(0, 6)));
      return opened;
    }
  }
}

/** F06e: the mock build's demo panel — open it, make one choice, and wait for it to close (or fail with its note). */
export async function demo(page: Page, choice: string) {
  const panel = page.getByRole("dialog", { name: "Live room demo" });
  if (!(await panel.isVisible())) {
    await page.getByRole("button", { name: "Live room demo (mock mode)" }).click();
  }
  await panel.getByRole("button", { name: choice, exact: true }).click();
  // A choice closes the panel; a refusal keeps it open with the reason.
  await expect(panel)
    .toBeHidden({ timeout: 10_000 })
    .catch(async (error: unknown) => {
      const note = await panel
        .getByRole("status")
        .textContent({ timeout: 1000 })
        .catch(() => null);
      throw new Error(`demo "${choice}": the panel stayed open${note ? `: ${note}` : ""}`, {
        cause: error,
      });
    });
}

/**
 * F06e: the room opened with its demo panel (no `reply` set up front), then put into a demo room through the panel;
 * returns once the page has subscribed again (the panel's reset cut its socket) and shows the room.
 */
export async function openDemoRoom(
  page: Page,
  request: APIRequestContext,
  testInfo: TestInfo,
  locale: Locale,
  room = "outbid",
) {
  await presetLocale(page, locale);
  const scope = scopeFor(testInfo);
  await useLiveScope(page, scope);
  const live = fakeLive(request, scope);
  await live.reset();
  await page.goto(`/drop/live/?id=${LIVE_DROP}`);
  await chooseDemoRoom(page, live, room);
  return live;
}

/**
 * Choose a room in the panel and wait for the page's new subscription (the reset forgot the scope's old ones), then
 * for the socket to count as healthy, so the next reset reconnects at the backoff's first step, not up to 8 s later.
 */
export async function chooseDemoRoom(page: Page, live: ReturnType<typeof fakeLive>, room: string) {
  await demo(page, room);
  await expect
    .poll(async () => (await live.state()).subs[LIVE_DROP] ?? 0, { timeout: 15_000 })
    .toBeGreaterThan(0);
  await page.waitForTimeout(LIVE_TIMING.healthyAfterMs + 200);
}
