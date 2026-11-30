import type { Schemas } from "@drop/api";
import { liveStory } from "@drop/live/testing";
import { describe, expect, it } from "vitest";
import { userStateOf, type RestUserState } from "./user-state";

const story = liveStory({ dropId: "d0000000-0000-4000-8000-0000000a1700", startedAtMs: 0 });

const dropMe: Schemas["MyDropState"] = {
  isRegistered: true,
  entryPaidSantim: 1000,
  bidsUsed: 3,
  // 0.13.31: the three receipts, their fees the rest of `spentSantim` (1000 + 200 + 300 + 500).
  bids: [200, 300, 500].map((feeSantim, i) => ({
    bidId: `00000000-0000-4000-8000-00000000000${i + 1}`,
    seq: 100 + i,
    bidNumber: i + 1,
    feeSantim,
    paidWith: "BALANCE" as const,
    acceptedAt: "2026-11-28T09:00:00.000Z",
  })),
  maxBids: 10,
  spentSantim: 2000,
  nextBidNumber: 4,
  nextFeeSantim: 800,
  isLeader: false,
};
const wallet = {
  balanceSantim: 6000,
  balanceCapSantim: 100000,
  freeTokens: 0,
  todaySpentSantim: 2000,
  dailyLimitSantim: 30000,
  waitingTopupSantim: 0,
  topupRoomSantim: 94000,
} satisfies Schemas["Wallet"];
const limits: Schemas["Limits"] = {
  dailyLimitSantim: 30000,
  monthlyLimitSantim: 200000,
  todaySpentSantim: 2000,
  monthSpentSantim: 9000,
  pendingDailyLimitSantim: null,
  pendingMonthlyLimitSantim: null,
  pendingEffectiveAt: null,
};
const rest = (at: number, overrides: Partial<RestUserState> = {}): RestUserState => ({
  dropMe,
  wallet,
  limits,
  at,
  ...overrides,
});

describe("userStateOf (F06a D1)", () => {
  it("`you` wins: every field from it, the source says so", () => {
    const you = story.you(3412, 2200);
    const state = userStateOf({ you, last: null, rest: rest(9_000) });
    expect(state).toEqual({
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
    });
  });

  it("fee and bid number come from one object: a `you` is never mixed with the REST fallback (AC 6)", () => {
    // `you` says bid 5 at ETB 10, the fallback bid 4 at ETB 8: the button must show 10 and send 5, never 8 with 5.
    const you = story.you(3412, 2200);
    const fromYou = userStateOf({ you, last: null, rest: rest(9_000) })!;
    expect([fromYou.nextBidNumber, fromYou.nextFeeSantim]).toEqual([5, 1000]);
    const fromRest = userStateOf({ you: null, last: null, rest: rest(9_000) })!;
    expect([fromRest.nextBidNumber, fromRest.nextFeeSantim]).toEqual([4, 800]);
    expect(fromRest.bidsUsed).toBe(3);
    expect(fromRest.spentSantim).toBe(2000);
  });

  it("without `you`: the drop's state from GET /drops/{id}/me, money from /wallet, the month from /me", () => {
    expect(userStateOf({ you: null, last: null, rest: rest(9_000) })).toEqual({
      source: "rest",
      isRegistered: true,
      bidsUsed: 3,
      spentSantim: 2000,
      nextBidNumber: 4,
      nextFeeSantim: 800,
      balanceSantim: 6000,
      isLeader: false,
      todaySpentSantim: 2000,
      dailyLimitSantim: 30000,
      monthSpentSantim: 9000,
      monthlyLimitSantim: 200000,
    });
  });

  it("after a resubscribe (`you` null) the newer of the last `you` and the REST answer wins — no flicker back", () => {
    const last = { you: story.you(3412, 2200), at: 10_000 };
    // The REST answer is older than the last `you`: keep showing the `you`.
    expect(userStateOf({ you: null, last, rest: rest(9_000) })?.nextBidNumber).toBe(5);
    // The refetch after the snapshot answered later and has seen the same bids: it is the newest (here: outbid since).
    const later = rest(11_000, {
      dropMe: { ...dropMe, bidsUsed: 4, nextBidNumber: 5, nextFeeSantim: 1000 },
    });
    expect(userStateOf({ you: null, last, rest: later })?.source).toBe("rest");
    // No REST answer yet: the last `you`.
    expect(userStateOf({ you: null, last, rest: null })?.source).toBe("you");
  });

  it("a REST answer that came later but counts fewer bids (it was on its way before the bid) doesn't win (L2)", () => {
    const last = {
      you: story.you(3412, 2200, { bidsUsed: 6, nextBidNumber: 7, nextFeeSantim: 2000 }),
      at: 10_000,
    };
    // GET /drops/{id}/me answered after the `you`, with the state from before the user's bid 6.
    const older = rest(11_000, {
      dropMe: { ...dropMe, bidsUsed: 5, nextBidNumber: 6, nextFeeSantim: 1500 },
    });
    expect(userStateOf({ you: null, last, rest: older })?.nextBidNumber).toBe(7);
    // One that has seen the bid wins.
    const seen = rest(11_000, {
      dropMe: { ...dropMe, bidsUsed: 6, nextBidNumber: 7, nextFeeSantim: 2000 },
    });
    expect(userStateOf({ you: null, last, rest: seen })?.source).toBe("rest");
  });

  it("nothing known yet (no `you`, a REST read still missing): null — the button shows syncing", () => {
    expect(userStateOf({ you: null, last: null, rest: null })).toBeNull();
  });
});
