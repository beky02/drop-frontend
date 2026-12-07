import { codeOf } from "./codes";
import { expect, type APIRequestContext, type Page, type TestInfo } from "@playwright/test";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import type { DropMessage } from "../packages/live/src/drop-state";
import { LIVE_TIMING } from "../packages/live/src/client";
import { liveStory, type LiveStory } from "../packages/live/src/testing/index";
import type { BidRow, Error as ChannelError } from "../packages/live/src/ws-types";
import { fakeLive, scopeFor, useLiveScope } from "./live";
import { MESSAGES, presetLocale, type Locale } from "./routes";
import { holdRequests } from "./welcome";

// The live room (F06a) in a mock build: how e2e/live-room.spec.ts (its states for `checkScreen()`
// and its flows) reaches each state — the plan's Screens and states table. The REST side is the browser mock (Selam_42 in the
// Galaxy A17); the socket is the fake live server, set up per test with `reply` and moved with `push`.

export const LIVE_STATES = [
  "joined",
  "joined-toast",
  "outbid",
  "leading",
  "placing",
  "checking",
  "placed",
  "too-late",
  "final",
  "last-call",
  "banner-final",
  "banner-last",
  "demo-low",
  "all-used",
  "reconnecting",
  "paused",
  "ended",
  "loading",
  "syncing",
  "offline",
  "not-found-socket",
  "replaced",
  // The lobby answered to a joined user while the drop's read fails for good: the room's Try again (F12a L2; F42).
  "stuck",
] as const;
export type LiveState = (typeof LIVE_STATES)[number];

export const LIVE_DROP = FIXTURE_IDS.galaxy;
/** 2,200 s in: phase 3 "Hot", 0:52 on the clock (the stories' room). */
export const AT = 2200;
/** 2,750 s in: phase 4 "Final". */
export const FINAL_AT = 2750;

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
    wallet,
    notJoined = false,
  }: {
    at?: number;
    messages?: (story: LiveStory) => (DropMessage | ChannelError)[];
    before?: (live: ReturnType<typeof fakeLive>) => Promise<void>;
    /** The browser mock's wallet before the room first reads `/wallet` (one server in production: as the `you`). */
    wallet?: { balanceSantim: number; waitingTopupSantim: number };
    /** REST agrees the user isn't in the drop (the lobby alone no longer sends the room away: main's fix, 29 Nov). */
    notJoined?: boolean;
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
  if (messages) await live.reply(LIVE_DROP, messages(story));
  await before?.(live);
  const held = wallet
    ? await holdRequests(page, "/wallet")
    : notJoined
      ? await holdRequests(page, `/drops/by-code/${codeOf(LIVE_DROP)}`)
      : null;
  await page.goto(`/drop/live/?code=${codeOf(LIVE_DROP)}`);
  if (held && notJoined) {
    await held.held();
    await page.waitForFunction(() => window.__dropMocks?.ready === true);
    await page.evaluate((drop) => {
      delete window.__dropMocks!.db.myDrops[drop];
    }, LIVE_DROP);
    await held.release();
  }
  if (held && wallet) {
    await held.held();
    await page.waitForFunction(() => window.__dropMocks?.ready === true);
    await page.evaluate((wallet) => Object.assign(window.__dropMocks!.db.wallet, wallet), wallet);
    await held.release();
  }
  return { story, live };
}

/**
 * The browser mock as the room's server state has it (one server in production): the user's bids in the Galaxy A17,
 * Meron_19 leading, and the next bid's seq after the room's 3411.
 */
export async function alignMock(page: Page, { bidsUsed }: { bidsUsed: number }) {
  await page.waitForFunction(() => window.__dropMocks?.ready === true);
  await page.evaluate(
    ({ drop, bidsUsed }) => {
      const db = window.__dropMocks!.db;
      db.myDrops[drop]!.bidsUsed = bidsUsed;
      db.leaders[drop] = "Meron_19";
      db.bids[drop] = [];
      db.drops[drop]!.bidCount = 3411;
    },
    { drop: LIVE_DROP, bidsUsed },
  );
}

/** C5's room (bid 5 at ETB 10, Meron_19 leading) with the mock aligned to it. */
async function c5Room(
  room: (options: Parameters<typeof openRoom>[4]) => Promise<LiveRoom>,
  page: Page,
) {
  const opened = await room({
    messages: (s) => [
      s.snapshot(3411, AT),
      s.you(3411, AT, { bidsUsed: 4, spentSantim: 2800, nextBidNumber: 5, nextFeeSantim: 1000 }),
    ],
  });
  await alignMock(page, { bidsUsed: 4 });
  await button(page, "back");
  return opened;
}

/** A toast in the shell's ToastHost (the toasts store, F24b). */
const toast = (page: Page, text: RegExp) =>
  expect(page.getByRole("status").filter({ hasText: text }).first()).toBeVisible();

const button = (page: Page, state: string) =>
  expect(page.locator(`button[data-state="${state}"]`)).toBeVisible();
/** The leader block's line for this user (V2: `data-tone`). */
const tone = (page: Page, value: string) =>
  expect(page.locator(`[data-tone="${value}"]`)).toBeVisible();

/** The regex-safe form of a message's text. */
const literal = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/**
 * The `phase.soon` banner for `phase` in the room's live region: `live.phaseBanner` with that phase's word and any time
 * (review S3: the bare phase word alone also matches the phase line and "Last call").
 */
const banner = async (page: Page, copy: (typeof MESSAGES)[Locale], phase: string) => {
  const [before, after] = copy.live.phaseBanner.split("{phase}") as [string, string];
  const pattern = `^${literal(before)}${literal(phase)}${literal(after)
    .replace(literal("{time}"), "\\d+:\\d\\d")
    .replace(literal("{reset}"), "\\d+:\\d\\d")}$`;
  await expect(page.getByRole("status").getByText(new RegExp(pattern))).toBeVisible();
  // With motion on it slides in (F28b): the checks read it at rest, as the user does after 220 ms.
  await page
    .locator("[data-phase-banner]")
    .evaluate((el) => Promise.all(el.getAnimations().map((animation) => animation.finished)));
};

/** The drop's phases with their names (B26): the room's Last call is a fifth phase, LAST at 0:10. */
const PHASES_WITH_LAST = [
  { fromS: 0, resetS: 300, kind: "WARMUP" },
  { fromS: 1200, resetS: 180, kind: "HEATING" },
  { fromS: 2100, resetS: 60, kind: "HOT" },
  { fromS: 2700, resetS: 30, kind: "FINAL" },
  { fromS: 2790, resetS: 10, kind: "LAST" },
] as const;
/** 2,795 s in: the LAST phase. */
const LAST_AT = 2795;
/** Outbid by Meron_19 after bid 4 (ETB 28): the board's outbid room. */
const OUTBID_YOU = {
  bidsUsed: 4,
  spentSantim: 2800,
  nextBidNumber: 5,
  nextFeeSantim: 1000,
} as const;
export const LEADING_YOU = {
  isLeader: true,
  bidsUsed: 5,
  spentSantim: 3800,
  nextBidNumber: 6,
  nextFeeSantim: 1500,
} as const;
/** The seconds since the story's start, now. */
const nowS = (story: LiveStory) => (Date.now() - story.startedAtMs) / 1000;

export async function reachLiveState(
  page: Page,
  request: APIRequestContext,
  testInfo: TestInfo,
  locale: Locale,
  state: LiveState,
): Promise<LiveRoom | null> {
  const room = (options: Parameters<typeof openRoom>[4]) =>
    openRoom(page, request, testInfo, locale, options);
  const copy = MESSAGES[locale];
  switch (state) {
    case "joined": {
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
      await tone(page, "joined");
      return opened;
    }
    case "joined-toast": {
      // The live join (C2 over Detail, F27b) into the room with its toast (design-spec §2.8: "Paying puts the user
      // straight into the room, with the toast"). Not in the drop first: Detail follows the lobby; once paid, the room.
      await presetLocale(page, locale);
      await page.addInitScript(() => window.sessionStorage.setItem("drop.mocks.demo", "off"));
      const scope = scopeFor(testInfo);
      await useLiveScope(page, scope);
      const live = fakeLive(request, scope);
      await live.reset();
      const story = liveStory({ dropId: LIVE_DROP, startedAtMs: Date.now() - AT * 1000 });
      await live.reply(LIVE_DROP, [story.lobby(3411, AT)]);
      // Every URL of the page from its first load, in order. Detail's own `?sheet=join` entries (it stacks the sheet over
      // itself a tick after drawing it, F58, and Next follows with its own write) can land late under load, after the
      // sheet is visible: a listener attached at the tap caught them in six final verifies (F91).
      const urls: string[] = [];
      page.on("framenavigated", (frame) => {
        if (frame === page.mainFrame()) urls.push(frame.url());
      });
      const held = await holdRequests(page, `/drops/by-code/${codeOf(LIVE_DROP)}`);
      await page.goto(`/drop/?code=${codeOf(LIVE_DROP)}&sheet=join`);
      await held.held();
      await page.waitForFunction(() => window.__dropMocks?.ready === true);
      await page.evaluate((drop) => {
        delete window.__dropMocks!.db.myDrops[drop];
      }, LIVE_DROP);
      await held.release();
      const sheet = page.getByRole("dialog", { name: copy.join.sheet.liveTitle });
      await expect(sheet).toBeVisible();
      // Paid, every sub gets the room: the joined user's snapshot and `you` (no bid yet).
      const snapshot = story.snapshot(3411, AT);
      await live.reply(LIVE_DROP, [
        { ...snapshot, recentBids: othersOnly(snapshot.recentBids), leaderHandle: "Meron_19" },
        story.you(3411, AT, {
          bidsUsed: 0,
          spentSantim: 1000,
          nextBidNumber: 1,
          nextFeeSantim: 200,
        }),
      ]);
      await sheet
        .getByRole("button", { name: copy.join.sheet.payLive.replace("{entry}", "ETB 10") })
        .click();
      await expect(page).toHaveURL(new RegExp(`/drop/live/\\?`));
      await toast(page, new RegExp(copy.join.sheet.toastTitle.replace(".", "\\.")));
      await button(page, "ready");
      await tone(page, "joined");
      // From the room on, never bounced back to the sheet by the lobby it followed before (review L3; the client asks for
      // the room when the room follows the drop, F23a).
      const inRoom = urls.findIndex((url) => url.includes("/drop/live/"));
      expect(inRoom).toBeGreaterThan(-1);
      expect(urls.slice(inRoom).filter((url) => url.includes("sheet=join"))).toEqual([]);
      return { story, live };
    }
    case "outbid":
    case "banner-final": {
      const opened = await room({
        messages: (s) => [s.snapshot(3411, AT), s.you(3411, AT, OUTBID_YOU)],
      });
      await button(page, "back");
      await tone(page, "outbid");
      if (state === "outbid") return opened;
      const { story, live } = opened;
      const now = nowS(story);
      // 60 s before the final phase (contract `phase.soon`).
      await live.push({ ...story.phaseSoon(3411, now, 3), at: story.at(now + 60) });
      await banner(page, copy, copy.common.phaseFinal);
      return opened;
    }
    case "leading":
    case "reconnecting": {
      const opened = await room({
        messages: (s) => [s.snapshot(3412, AT), s.you(3412, AT, LEADING_YOU)],
      });
      await button(page, "leading");
      await tone(page, "leading");
      if (state === "leading") return opened;
      await opened.live.silence();
      await button(page, "off");
      await expect(page.getByText(copy.live.offBanner)).toBeVisible({ timeout: 10_000 });
      return opened;
    }
    case "placing":
    case "checking": {
      await holdRequests(page, `/drops/${LIVE_DROP}/bids`);
      const opened = await c5Room(room, page);
      await page.locator('button[data-state="back"]').click();
      await button(page, "sending");
      // Past the decision ceiling + 1 s (`/config`): still locked, "Still checking your bid…" (O26).
      if (state === "checking")
        await expect(page.locator('button[data-state="checking"]')).toBeVisible({ timeout: 8_000 });
      return opened;
    }
    case "placed": {
      const opened = await c5Room(room, page);
      await page.locator('button[data-state="back"]').click();
      await toast(page, /#5/);
      const { story, live } = opened;
      const bidAt = nowS(story);
      await live.push(story.bid(3412, bidAt), story.you(3412, bidAt, LEADING_YOU));
      await button(page, "leading");
      return opened;
    }
    case "too-late": {
      const opened = await c5Room(room, page);
      await page.evaluate(() => window.__dropMocks!.use("bid:TOO_LATE", { once: true }));
      await page.locator('button[data-state="back"]').click();
      await button(page, "ended");
      await toast(page, /0\.4/);
      return opened;
    }
    case "final": {
      const opened = await room({
        at: FINAL_AT,
        messages: (s) => [
          s.snapshot(3411, FINAL_AT, { deadlineAt: s.at(FINAL_AT + 8) }),
          s.you(3411, FINAL_AT, OUTBID_YOU),
        ],
      });
      await expect(page.locator('[data-phase="FINAL"]')).toBeVisible();
      return opened;
    }
    case "last-call":
    case "banner-last": {
      const at = state === "last-call" ? LAST_AT : 2725;
      const opened = await room({
        at,
        messages: (s) => [
          // 3411: an odd seq is Meron_19's bid (the stories'), so the snapshot's leader and the user's `you` agree.
          s.snapshot(3411, at, {
            phases: [...PHASES_WITH_LAST],
            phaseIndex: state === "last-call" ? 4 : 3,
            resetS: state === "last-call" ? 10 : 30,
            nextPhaseAt: state === "last-call" ? null : s.at(2790),
            deadlineAt: s.at(at + (state === "last-call" ? 8 : 40)),
          }),
          s.you(3411, at, OUTBID_YOU),
        ],
      });
      if (state === "last-call") {
        await expect(page.locator('[data-phase="LAST"]')).toBeVisible();
        return opened;
      }
      // The room first (subscribed): a push before it reaches no one.
      await expect(page.locator('[data-phase="FINAL"]')).toBeVisible();
      await button(page, "back");
      const { story, live } = opened;
      const now = nowS(story);
      await live.push({
        ...story.phaseSoon(3411, now, 3),
        nextPhaseIndex: 4,
        newResetS: 10,
        at: story.at(now + 60),
      });
      await banner(page, copy, copy.common.phaseLast);
      return opened;
    }
    case "demo-low": {
      const opened = await room({
        messages: (s) => [
          s.snapshot(3411, AT),
          s.you(3411, AT, { ...OUTBID_YOU, balanceSantim: 400 }),
        ],
      });
      await button(page, "demoLow");
      await tone(page, "low");
      return opened;
    }
    case "all-used": {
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
    case "paused": {
      const opened = await room({
        messages: (s) => [
          s.snapshot(3412, AT, { status: "PAUSED" }),
          s.paused(3412, AT),
          // 3412 is the user's bid (even seqs): their `you` agrees that they lead.
          s.you(3412, AT, LEADING_YOU),
        ],
      });
      await button(page, "paused");
      await expect(page.getByText(copy.live.pausedStatus)).toBeVisible();
      return opened;
    }
    case "ended": {
      const opened = await room({
        messages: (s) => [
          s.snapshot(3412, AT, { deadlineAt: s.at(AT - 1) }),
          s.you(3412, AT, LEADING_YOU),
        ],
      });
      await button(page, "ended");
      await expect(page.getByText(copy.live.endedStatus)).toBeVisible();
      return opened;
    }
    case "loading": {
      const opened = await room({});
      await expect(page.locator('[aria-busy="true"]').first()).toBeVisible();
      return opened;
    }
    case "syncing": {
      await holdRequests(page, `/drops/${LIVE_DROP}/me`);
      const opened = await room({ messages: (s) => [s.snapshot(3411, AT)] });
      await button(page, "syncing");
      return opened;
    }
    case "offline": {
      const opened = await room({ before: (live) => live.refuse(60_000) });
      await expect(page.getByRole("heading", { name: copy.states.offTitle })).toBeVisible({
        timeout: 15_000,
      });
      return opened;
    }
    case "not-found-socket": {
      const opened = await room({
        messages: (s) => [
          { type: "error", code: "NOT_FOUND", dropId: LIVE_DROP, serverTime: s.at(AT) },
        ],
      });
      await expect(page.getByRole("heading", { name: copy.detail.notFound })).toBeVisible();
      return opened;
    }
    case "stuck": {
      // A refused read is final (no retry): with the socket on the lobby, the room offers Try again, never a spinner.
      await page.addInitScript(() =>
        window.sessionStorage.setItem("drop.mocks", JSON.stringify(["drop:FORBIDDEN"])),
      );
      const opened = await room({ messages: (s) => [s.lobby(3411, AT)] });
      // F57b: the drop came with its code (by-code seeds it), so the room asks the socket again and re-reads the drop
      // after each wait (refused) before it gives up: about 11 s.
      await expect(page.getByRole("heading", { name: copy.common.errorTitle })).toBeVisible({
        timeout: 20_000,
      });
      await expect(page.getByRole("button", { name: copy.common.tryAgain })).toBeVisible();
      return opened;
    }
    case "replaced": {
      const opened = await room({ messages: (s) => [s.snapshot(3412, AT), s.you(3412, AT)] });
      await expect(page.getByRole("list")).toBeVisible(); // the room, live
      await opened.live.drop(4409);
      await expect(page.getByRole("heading", { name: copy.common.errorTitle })).toBeVisible();
      return opened;
    }
  }
}

export const DEMO_PILL = "Live room demo (mock mode)";
export const DEMO_PANEL_STATES = ["collapsed", "open"] as const;
export type DemoPanelState = (typeof DEMO_PANEL_STATES)[number];

/** Opens the collapsed panel and waits for its dialog. */
export async function openDemoPanel(page: Page) {
  await page.getByRole("button", { name: DEMO_PILL }).click();
  await expect(page.getByRole("dialog", { name: "Live room demo" })).toBeVisible();
}

/** F06e: the mock build's demo panel — open it, make one choice, and wait for it to close (or fail with its note). */
export async function demo(page: Page, choice: string) {
  const panel = page.getByRole("dialog", { name: "Live room demo" });
  if (!(await panel.isVisible())) {
    await page.getByRole("button", { name: DEMO_PILL }).click();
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

/** The mock build's demo panel on every load (presetLocale turns it off): after presetLocale, whose script runs first. */
export async function demoOn(page: Page) {
  await page.addInitScript(() => window.sessionStorage.removeItem("drop.mocks.demo"));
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
  await demoOn(page);
  const scope = scopeFor(testInfo);
  await useLiveScope(page, scope);
  const live = fakeLive(request, scope);
  await live.reset();
  await page.goto(`/drop/live/?code=${codeOf(LIVE_DROP)}`);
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
