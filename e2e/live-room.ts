import { expect, type APIRequestContext, type Page, type TestInfo } from "@playwright/test";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import type { DropMessage } from "../packages/live/src/drop-state";
import { liveStory, type LiveStory } from "../packages/live/src/testing/index";
import type { BidRow } from "../packages/live/src/ws-types";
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
] as const;
export type LiveState = (typeof LIVE_STATES)[number];

export const LIVE_DROP = FIXTURE_IDS.galaxy;
/** 2,200 s in: phase 3 "Hot", 0:52 on the clock (the stories' room). */
const AT = 2200;
/** 2,750 s in: phase 4 "Final". */
const FINAL_AT = 2750;

/** C1's feed: other people's bids only (the stories' even seqs are the user's). */
const othersOnly = (rows: BidRow[]) =>
  rows.map((row, i) => ({ ...row, handle: ["Meron_19", "Abel_77", "Hana_8"][i % 3]! }));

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
  }: {
    at?: number;
    messages?: (story: LiveStory) => DropMessage[];
    before?: (live: ReturnType<typeof fakeLive>) => Promise<void>;
  } = {},
): Promise<LiveRoom> {
  await presetLocale(page, locale);
  const scope = scopeFor(testInfo);
  await useLiveScope(page, scope);
  const live = fakeLive(request, scope);
  await live.reset();
  const story = liveStory({ dropId: LIVE_DROP, startedAtMs: Date.now() - at * 1000 });
  if (messages) await live.reply(LIVE_DROP, messages(story));
  await before?.(live);
  await page.goto(`/drop/live/?id=${LIVE_DROP}`);
  return { story, live };
}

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
  }
}
