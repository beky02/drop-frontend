// F28a AC3: the bid bar and the leader block's line from the server's `you` and the ladder only — each §6b button state
// with its price and hint; the spend line with and without `maxBids`; no daily, monthly or near-limit with safer play
// off; the demo line with top-ups off; "Still checking" past the ceiling (O26).
import { describe, expect, it } from "vitest";
import { roomState, type RoomInput } from "./room-state";
import type { UserState } from "./user-state";

const LADDER = [200, 300, 500, 800, 1000, 1500, 2000, 2500, 3000, 4000];

/** Selam_42 has bid 4 times (ETB 28 with the entry), Meron_19 leads, bid 5 is ETB 10 — the outbid board. */
const user: UserState = {
  source: "you",
  isRegistered: true,
  bidsUsed: 4,
  spentSantim: 2800,
  nextBidNumber: 5,
  nextFeeSantim: 1000,
  balanceSantim: 8500,
  isLeader: false,
  todaySpentSantim: 2800,
  dailyLimitSantim: 30000,
  monthSpentSantim: 2800,
  monthlyLimitSantim: 200000,
};
const base: RoomInput = {
  status: "LIVE",
  connection: "live",
  remainingMs: 47_000,
  isRegisteredOnSocket: true,
  leaderHandle: "Meron_19",
  ladderSantim: LADDER,
  maxSpendSantim: 16800,
  maxBids: null,
  phaseIndex: 2,
  phaseCount: 4,
  user,
  myHandle: "Selam_42",
  youAhead: false,
  sending: false,
  checking: false,
  topupRoomSantim: null,
  topup: false,
  saferPlay: false,
};
const room = (input: Partial<RoomInput> = {}, you: Partial<UserState> = {}) =>
  roomState({ ...base, ...input, user: input.user === null ? null : { ...user, ...you } });
const player = (state: ReturnType<typeof roomState>) => {
  if (state.kind !== "player") throw new Error(`expected a player, got ${state.kind}`);
  return state;
};

describe("roomState (F28a AC3)", () => {
  it("outbid: Bid back with bid 5's fee and number, the outbid line, then bid 6's fee from the ladder", () => {
    const state = player(room());
    expect(state.button).toEqual({ state: "back", feeSantim: 1000, bidNumber: 5 });
    expect(state.tone).toEqual({ kind: "outbid" });
    expect(state.hint).toEqual({ key: "hBack", thenSantim: 1500 });
    expect(state.spend).toEqual({
      bidsLeft: 6,
      maxBids: 10,
      spentSantim: 2800,
      maxSpendSantim: 16800,
    });
  });

  it("just joined: Bid with the first fee, 'You're in. Your first bid is …', then bid 2's fee and the most bids", () => {
    const state = player(
      room(
        {},
        { bidsUsed: 0, spentSantim: 1000, nextBidNumber: 1, nextFeeSantim: 200, isLeader: false },
      ),
    );
    expect(state.button).toEqual({ state: "ready", feeSantim: 200, bidNumber: 1 });
    expect(state.tone).toEqual({ kind: "joined", feeSantim: 200 });
    expect(state.hint).toEqual({ key: "hBid", thenSantim: 300, maxBids: 10 });
  });

  it("the spend line counts against the server's maxBids when it sends one, else the ladder's length", () => {
    expect(player(room({ maxBids: 8 })).spend).toMatchObject({ bidsLeft: 4, maxBids: 8 });
    expect(player(room({ maxBids: null })).spend).toMatchObject({ bidsLeft: 6, maxBids: 10 });
  });

  it("the last bid's hint says it is the last one", () => {
    const state = player(room({}, { bidsUsed: 9, nextBidNumber: 10, nextFeeSantim: 4000 }));
    expect(state.hint).toEqual({ key: "nextLast", feeSantim: 4000 });
  });

  it("leading (both answers agree): locked 'You're leading', the green line, 'We'll buzz you'", () => {
    const state = player(room({ leaderHandle: "Selam_42" }, { isLeader: true }));
    expect(state.button).toEqual({ state: "leading" });
    expect(state.tone).toEqual({ kind: "leading" });
    expect(state.hint).toEqual({ key: "hLead" });
  });

  it("all bids used = the max reached: one state, 'the ETB 168 max' only when the server's spend is the max", () => {
    const used = { bidsUsed: 10, nextBidNumber: null, nextFeeSantim: null };
    const atMax = player(room({}, { ...used, spentSantim: 16800 }));
    expect(atMax.button).toEqual({ state: "allused", maxBids: 10 });
    expect(atMax.tone).toEqual({ kind: "allUsed", maxBids: 10 });
    expect(atMax.hint).toEqual({ key: "hintAll", maxSpendSantim: 16800 });
    expect(player(room({}, { ...used, spentSantim: 16000 })).hint).toBeNull();
  });

  it("safer play off (phase 1): no daily or monthly state even at the limit; on: the limit state and its link", () => {
    const atDaily = { todaySpentSantim: 29_500 };
    const off = player(room({ saferPlay: false }, atDaily));
    expect(off.button).toEqual({ state: "back", feeSantim: 1000, bidNumber: 5 });
    expect(off.limitsLink).toBe(false);
    const on = player(room({ saferPlay: true }, atDaily));
    expect(on.button).toEqual({ state: "daily" });
    expect(on.limitsLink).toBe(true);
  });

  it("safer play off: spend counted above both limits (0.13.23, B20c) holds nothing and says nothing", () => {
    const over = { todaySpentSantim: 45_000, monthSpentSantim: 250_000 };
    const off = player(room({ saferPlay: false }, over));
    expect(off.button).toEqual({ state: "back", feeSantim: 1000, bidNumber: 5 });
    expect(off.today).toBeNull();
    expect(off.limitsLink).toBe(false);
  });

  it("the today line (safer play on): from 80 % of the daily limit near, from 100 % at; none below or with safer play off", () => {
    const today = (saferPlay: boolean, todaySpentSantim: number) =>
      player(room({ saferPlay }, { todaySpentSantim })).today;
    expect(today(true, 24_000)).toEqual({
      spentSantim: 24_000,
      limitSantim: 30_000,
      level: "near",
    });
    expect(today(true, 23_999)).toBeNull();
    expect(today(true, 30_000)).toEqual({ spentSantim: 30_000, limitSantim: 30_000, level: "at" });
    expect(today(false, 29_500)).toBeNull();
    // It stays while a bid is in flight (the server's spend, not this tap's).
    expect(
      player(room({ saferPlay: true, sending: true }, { todaySpentSantim: 24_600 })).today,
    ).toMatchObject({ level: "near" });
  });

  it("top-ups off (phase 1), balance under the next fee: the disabled demo button, the demo line, balance · next bid", () => {
    const state = player(room({ topup: false }, { balanceSantim: 400 }));
    expect(state.button).toEqual({ state: "demoLow", feeSantim: 1000 });
    expect(state.tone).toEqual({ kind: "low", demo: true, feeSantim: 1000 });
    expect(state.hint).toEqual({ key: "topupStatus", balanceSantim: 400, feeSantim: 1000 });
  });

  it("top-ups on (phase 2), the final phase: no top-up offered, nothing to tap (design-spec §8.6; review S4)", () => {
    const state = player(
      room({ topup: true, phaseIndex: 3, phaseCount: 4 }, { balanceSantim: 400 }),
    );
    expect(state.button).toEqual({ state: "topup", paused: true });
    expect(state.hint).toEqual({ key: "finalTopupPaused" });
  });

  it("a bid in flight stays locked over offline, 0:00 and a pause until its answer (review Q8)", () => {
    for (const input of [
      { connection: "offline" as const },
      { remainingMs: 0 },
      { status: "PAUSED" as const },
    ]) {
      expect(player(room({ ...input, sending: true })).button, JSON.stringify(input)).toEqual({
        state: "sending",
      });
    }
  });

  it("top-ups on (phase 2): the top-up button naming the smallest chip that covers the shortfall", () => {
    const state = player(room({ topup: true }, { balanceSantim: 400 }));
    expect(state.button).toMatchObject({ state: "topup" });
    expect(state.tone).toEqual({ kind: "low", demo: false, feeSantim: 1000 });
  });

  it("a bid in flight: 'Placing bid…' locked; past the ceiling + 1 s: 'Still checking your bid…', still locked", () => {
    const placing = player(room({ sending: true }));
    expect(placing.button).toEqual({ state: "sending" });
    expect(placing.hint).toEqual({ key: "hLoad" });
    const checking = player(room({ sending: true, checking: true }));
    expect(checking.button).toEqual({ state: "checking" });
    expect(checking.hint).toEqual({ key: "hCheck" });
    // The line under the leader keeps the server's word (still outbid), never "you're leading".
    expect(checking.tone).toEqual({ kind: "outbid" });
  });

  it("the connection lost: off before anything else; ended at 0:00 or past LIVE; paused; no user state: syncing", () => {
    expect(player(room({ connection: "stale" })).button).toEqual({ state: "off" });
    expect(player(room({ remainingMs: 0 })).button).toEqual({ state: "ended" });
    expect(player(room({ status: "AWARDED", connection: "offline" })).button).toEqual({
      state: "ended",
    });
    // F12c L1: a silent socket's held deadline is no clock (a bid in the silence moved it): off, not ended. Only the
    // server's own status ends a drop while the socket is quiet.
    expect(player(room({ remainingMs: -5000, connection: "stale" })).button).toEqual({
      state: "off",
    });
    expect(player(room({ remainingMs: 0, connection: "offline" })).button).toEqual({
      state: "off",
    });
    expect(player(room({ status: "PAUSED" })).button).toEqual({ state: "paused" });
    const syncing = player(room({ user: null }));
    expect(syncing.button).toEqual({ state: "syncing" });
    expect(syncing.tone).toBeNull();
    expect(syncing.spend).toBeNull();
  });

  it("a LIVE drop whose clock isn't known yet (no offset) isn't ended", () => {
    expect(player(room({ remainingMs: null })).button).toEqual({
      state: "back",
      feeSantim: 1000,
      bidNumber: 5,
    });
  });

  it("not registered (the socket's word, or the user state's): spectator", () => {
    expect(room({ isRegisteredOnSocket: false, user: null }).kind).toBe("spectator");
    expect(room({}, { isRegistered: false }).kind).toBe("spectator");
  });

  it("the user's `you` leads ahead of the public bid: locked, no line; a REST state's stale isLeader: outbid (review L1)", () => {
    const leads = { isLeader: true, bidsUsed: 5, nextBidNumber: 6, nextFeeSantim: 1500 };
    const ahead = player(room({ youAhead: true }, leads));
    expect(ahead.button).toEqual({ state: "syncing" });
    expect(ahead.tone).toBeNull();
    const stale = player(room({ youAhead: false }, leads));
    expect(stale.button).toEqual({ state: "back", feeSantim: 1500, bidNumber: 6 });
    expect(stale.tone).toEqual({ kind: "outbid" });
  });

  it("the user's own handle leading before `you` agrees: no outbid line by the user's own name", () => {
    const state = player(room({ leaderHandle: "Selam_42" }, { isLeader: false }));
    expect(state.tone).toBeNull();
  });
});
