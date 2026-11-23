import { describe, expect, it } from "vitest";
import { roomState, type RoomInput } from "./room-state";
import type { UserState } from "./user-state";

const LADDER = [200, 300, 500, 800, 1000, 1500, 2000, 2500, 3000, 4000];

/** Selam_42 has bid 4 times (ETB 28 with the entry), Meron_19 leads, bid 5 is ETB 10 — the C5 room. */
const user: UserState = {
  source: "you",
  isRegistered: true,
  bidsUsed: 4,
  spentSantim: 2800,
  nextBidNumber: 5,
  nextFeeSantim: 1000,
  balanceSantim: 8500,
  freeTokens: 0,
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
  phaseIndex: 2,
  phaseCount: 4,
  user,
  myHandle: "Selam_42",
  freeTokensFirst: true,
  sending: false,
};
const room = (input: Partial<RoomInput> = {}, you: Partial<UserState> = {}) =>
  roomState({ ...base, ...input, user: input.user === null ? null : { ...user, ...you } });
const player = (state: ReturnType<typeof roomState>) => {
  if (state.kind !== "player") throw new Error(`expected a player, got ${state.kind}`);
  return state;
};

describe("roomState (F06 plan D3)", () => {
  it("C5 outbid: Bid back with bid 5's fee and number, amber by the leader, next and then from the ladder", () => {
    const state = player(room());
    expect(state.button).toEqual({ state: "back", feeSantim: 1000, bidNumber: 5 });
    expect(state.status).toEqual({ status: "outbid", by: "Meron_19" });
    expect(state.hint).toEqual({ key: "next", feeSantim: 1000, thenSantim: 1500 });
    expect(state.spend).toEqual({
      bidsLeft: 6,
      spentSantim: 2800,
      maxSpendSantim: 16800,
      today: { spentSantim: 2800, limitSantim: 30000 },
    });
  });

  it("C1 not yet bid: Bid with the first fee, 'You haven't bid yet'", () => {
    const state = player(
      room(
        { leaderHandle: "Meron_19" },
        { bidsUsed: 0, spentSantim: 1000, nextBidNumber: 1, nextFeeSantim: 200 },
      ),
    );
    expect(state.button).toEqual({ state: "ready", feeSantim: 200, bidNumber: 1 });
    expect(state.status).toEqual({ status: "notYet" });
    expect(state.hint).toEqual({ key: "next", feeSantim: 200, thenSantim: 300 });
  });

  it("the last bid's hint says it is the last one", () => {
    const state = player(
      room({}, { bidsUsed: 9, nextBidNumber: 10, nextFeeSantim: 4000, spentSantim: 12800 }),
    );
    expect(state.hint).toEqual({ key: "nextLast", feeSantim: 4000 });
  });

  describe("leading needs isLeader and the user's handle as leader (AC 2)", () => {
    it("both: C4, locked, 'We'll let you know'", () => {
      const state = player(room({ leaderHandle: "Selam_42" }, { isLeader: true }));
      expect(state.button).toEqual({ state: "leading" });
      expect(state.status).toEqual({ status: "leading" });
      expect(state.hint).toEqual({ key: "hintLeading" });
    });
    it("isLeader alone (a stale /drops/{id}/me, someone bid since): outbid", () => {
      const state = player(room({ leaderHandle: "Meron_19" }, { isLeader: true }));
      expect(state.button).toEqual({ state: "back", feeSantim: 1000, bidNumber: 5 });
      expect(state.status).toEqual({ status: "outbid", by: "Meron_19" });
    });
    it("the handle alone (the server hasn't said so): not leading, and no 'outbid by' yourself", () => {
      const state = player(room({ leaderHandle: "Selam_42" }, { isLeader: false }));
      expect(state.button).toEqual({ state: "back", feeSantim: 1000, bidNumber: 5 });
      expect(state.status).toBeNull();
    });
    it("no handle known yet (GET /me): not leading, and never 'outbid by' the user's own handle (L1)", () => {
      const state = player(room({ leaderHandle: "Selam_42", myHandle: null }, { isLeader: true }));
      expect(state.button).toEqual({ state: "syncing" });
      expect(state.status).toBeNull();
      // Not the leader by the server's word: someone else's handle isn't "outbid by" until we know ours.
      const notLeader = player(room({ leaderHandle: "Meron_19", myHandle: null }));
      expect(notLeader.status).toBeNull();
    });
  });

  it("a leader with every bid used still reads leading (the more useful line)", () => {
    const state = player(
      room(
        { leaderHandle: "Selam_42" },
        { isLeader: true, bidsUsed: 10, nextBidNumber: null, nextFeeSantim: null },
      ),
    );
    expect(state.button).toEqual({ state: "leading" });
  });

  describe("C9b all bids used", () => {
    it("at the max: allused with the ladder's length, the max hint", () => {
      const state = player(
        room({}, { bidsUsed: 10, nextBidNumber: null, nextFeeSantim: null, spentSantim: 16800 }),
      );
      expect(state.button).toEqual({ state: "allused", maxBids: 10 });
      expect(state.status).toEqual({ status: "allUsed", maxBids: 10 });
      expect(state.hint).toEqual({ key: "hintAll", maxSpendSantim: 16800 });
      expect(state.spend?.bidsLeft).toBe(0);
    });
    it("C9b hint only at the max: a token bid kept the spend under it, so no 'max' line (D4)", () => {
      const state = player(
        room({}, { bidsUsed: 10, nextBidNumber: null, nextFeeSantim: null, spentSantim: 14800 }),
      );
      expect(state.button).toEqual({ state: "allused", maxBids: 10 });
      expect(state.hint).toBeNull();
    });
  });

  describe("C9c limits, by core-ts limitCheck on the next fee", () => {
    it("daily: the next fee would pass the daily limit", () => {
      const state = player(room({}, { todaySpentSantim: 29_500 }));
      expect(state.button).toEqual({ state: "daily" });
      expect(state.status).toEqual({ status: "daily", limitSantim: 30000 });
      expect(state.limitsLink).toBe(true);
      expect(state.hint).toBeNull();
    });
    it("exactly at the limit after this fee is still allowed", () => {
      expect(player(room({}, { todaySpentSantim: 29_000 })).button.state).toBe("back");
    });
    it("monthly (Q1): the monthly copy, the same link", () => {
      const state = player(room({}, { monthSpentSantim: 199_500 }));
      expect(state.button).toEqual({ state: "monthly" });
      expect(state.status).toEqual({ status: "monthly", limitSantim: 200000 });
      expect(state.limitsLink).toBe(true);
    });
    it("a usable free token pays: token bids don't count toward the limits (contract POST /bids)", () => {
      expect(player(room({}, { todaySpentSantim: 29_500, freeTokens: 1 })).button.state).toBe(
        "back",
      );
    });
    it("…unless the user chose not to use free bids first", () => {
      expect(
        player(room({ freeTokensFirst: false }, { todaySpentSantim: 29_500, freeTokens: 1 })).button
          .state,
      ).toBe("daily");
    });
  });

  describe("C9a top up", () => {
    it("balance short of the next fee: the shortfall rounded up to a preset, balance and fee in the status", () => {
      const state = player(room({}, { balanceSantim: 400 }));
      expect(state.button).toEqual({ state: "topup", amountSantim: 5000 });
      expect(state.status).toEqual({ status: "topup", balanceSantim: 400, nextFeeSantim: 1000 });
      expect(state.hint).toEqual({ key: "hintTopup" });
    });
    it("final phase: paused, 'Top-ups are paused in the final phase' (design-spec §8.6)", () => {
      const state = player(room({ phaseIndex: 3 }, { balanceSantim: 400 }));
      expect(state.button).toEqual({ state: "topup", paused: true });
      expect(state.hint).toEqual({ key: "finalTopupPaused" });
    });
    it("a usable free token pays the bid: no top-up", () => {
      expect(player(room({}, { balanceSantim: 400, freeTokens: 2 })).button.state).toBe("back");
    });
  });

  describe("a free bid token pays the next bid (F06b B14)", () => {
    it("the free label, the tokens left and the fee the balance pays without one", () => {
      const state = player(room({}, { freeTokens: 2 }));
      expect(state.button).toEqual({ state: "back", feeSantim: 1000, bidNumber: 5, free: true });
      expect(state.hint).toEqual({ key: "hintFree", count: 2, feeSantim: 1000 });
      expect(
        player(room({}, { freeTokens: 1, bidsUsed: 0, nextBidNumber: 1, nextFeeSantim: 200 }))
          .button,
      ).toEqual({ state: "ready", feeSantim: 200, bidNumber: 1, free: true });
    });
    it("paid when the user chose not to use free bids first, or holds none", () => {
      expect(player(room({ freeTokensFirst: false }, { freeTokens: 2 })).button).toEqual({
        state: "back",
        feeSantim: 1000,
        bidNumber: 5,
      });
      expect(player(room({}, { freeTokens: 0 })).hint).toEqual({
        key: "next",
        feeSantim: 1000,
        thenSantim: 1500,
      });
    });
  });

  describe("C2: a bid in flight (F06b B5, B6)", () => {
    it("sending, 'stays locked until we confirm', the status line as it was", () => {
      const state = player(room({ sending: true }));
      expect(state.button).toEqual({ state: "sending" });
      expect(state.hint).toEqual({ key: "hintLoading" });
      expect(state.status).toEqual({ status: "outbid", by: "Meron_19" });
    });
    it("wins over every other state until the answer (F03b): leading, off, ended, no user state", () => {
      expect(
        player(room({ sending: true }, { isLeader: true, nextBidNumber: 6 })).button.state,
      ).toBe("sending");
      expect(player(room({ sending: true, connection: "stale" })).button.state).toBe("sending");
      expect(player(room({ sending: true, remainingMs: 0 })).button.state).toBe("sending");
      expect(player(room({ sending: true, user: null })).button.state).toBe("sending");
    });
  });

  it("C10: stale or offline → off, 'Connection lost', the clock runs on the server — before any other state", () => {
    for (const connection of ["stale", "offline"] as const) {
      const state = player(room({ connection, leaderHandle: "Selam_42" }, { isLeader: true }));
      expect(state.button).toEqual({ state: "off" });
      expect(state.status).toEqual({ status: "offline" });
      expect(state.hint).toEqual({ key: "hintOff" });
    }
  });

  it("C8: the clock at 0:00 or a status past LIVE → ended, before off", () => {
    for (const input of [
      { remainingMs: 0 },
      { remainingMs: -400 },
      { status: "CLOSED" as const },
      { status: "AWARDED" as const, connection: "stale" as const },
      { status: "CANCELLED" as const },
    ]) {
      const state = player(room(input));
      expect(state.button).toEqual({ state: "ended" });
      expect(state.status).toEqual({ status: "ended" });
      expect(state.hint).toBeNull();
    }
  });

  it("a LIVE drop whose clock isn't known yet (no offset) isn't ended", () => {
    expect(player(room({ remainingMs: null })).button.state).toBe("back");
  });

  it("paused by DROP (Q2): the paused button and line", () => {
    const state = player(room({ status: "PAUSED", remainingMs: 31_000 }));
    expect(state.button).toEqual({ state: "paused" });
    expect(state.status).toEqual({ status: "paused" });
  });

  it("no user state yet (Q2): syncing, no status line, no spend bar", () => {
    const state = player(room({ user: null }));
    expect(state.button).toEqual({ state: "syncing" });
    expect(state.status).toBeNull();
    expect(state.spend).toBeNull();
  });

  it("spectator: not registered on the socket and no user state, or the user state says so", () => {
    expect(room({ user: null, isRegisteredOnSocket: false }).kind).toBe("spectator");
    expect(room({ isRegisteredOnSocket: true }, { isRegistered: false }).kind).toBe("spectator");
    expect(room({ isRegisteredOnSocket: false }, { isRegistered: true }).kind).toBe("player");
  });
});
