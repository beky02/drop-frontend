import type { Schemas } from "@drop/api";
import { describe, expect, it } from "vitest";
import {
  lockedAt,
  moreWinners,
  rowFee,
  silenceSeconds,
  spendLine,
  winnerView,
} from "./winner-view";

type Result = Schemas["DropResult"];

const RESULT: Result = {
  dropId: "d0000000-0000-4000-8000-000000000002",
  code: "DR-0006J",
  status: "AWARDED",
  winnerHandle: "Hana_08",
  endedAt: "2026-12-08T17:31:47.412Z",
  winningBid: { seq: 1146, handle: "Hana_08", acceptedAt: "2026-12-08T17:31:37.412Z" },
  bidderCount: 133,
  winnerBidsUsed: 5,
  winnerSpentSantim: 3800,
  winnerPhoneMask: null,
  closedAt: "2026-12-08T17:31:47.412Z",
  totalBids: 1146,
  finalHash: "a".repeat(64),
  cancelReason: null,
  refundedSantim: null,
  mine: null,
};

describe("winnerView (F103): what the page shows for the server's result", () => {
  it("not over yet (409 → null): pending, and says when the drop hasn't started", () => {
    expect(winnerView(null, "LIVE")).toEqual({ kind: "pending", scheduled: false });
    expect(winnerView(null, "CLOSED")).toEqual({ kind: "pending", scheduled: false });
    expect(winnerView(null, "SCHEDULED")).toEqual({ kind: "pending", scheduled: true });
  });

  it("delivery: Delivered only when FULFILLED, On its way while AWARDED, nothing for a forfeited prize (AC4)", () => {
    expect(winnerView({ ...RESULT, status: "FULFILLED" }, "FULFILLED")).toEqual({
      kind: "won",
      delivery: "delivered",
    });
    expect(winnerView(RESULT, "AWARDED")).toEqual({ kind: "won", delivery: "onItsWay" });
    expect(winnerView({ ...RESULT, status: "FORFEITED" }, "FORFEITED")).toEqual({
      kind: "won",
      delivery: null,
    });
  });

  it("cancelled (and an old POSTPONED result): the cancelled card, with the admin's public reason (never a POSTPONED one's)", () => {
    const cancelled = { ...RESULT, status: "CANCELLED" as const, winnerHandle: null };
    expect(winnerView({ ...cancelled, cancelReason: "Power cut" }, "CANCELLED")).toEqual({
      kind: "cancelled",
      reason: "Power cut",
    });
    expect(
      winnerView({ ...cancelled, status: "POSTPONED", cancelReason: "Power cut" }, "POSTPONED"),
    ).toEqual({
      kind: "cancelled",
      reason: null,
    });
  });

  it("no winner: NO_WINNER, or a won status without a handle", () => {
    expect(winnerView({ ...RESULT, status: "NO_WINNER", winnerHandle: null }, "NO_WINNER")).toEqual(
      { kind: "noWinner" },
    );
    expect(winnerView({ ...RESULT, winnerHandle: null }, "AWARDED")).toEqual({ kind: "noWinner" });
  });
});

describe("silenceSeconds (AC2): closedAt − the winning bid's acceptedAt, rounded down", () => {
  it("whole seconds, rounded down", () => {
    expect(silenceSeconds("2026-12-08T17:31:47.412Z", "2026-12-08T17:31:37.412Z")).toBe(10);
    expect(silenceSeconds("2026-12-08T17:31:47.411Z", "2026-12-08T17:31:37.412Z")).toBe(9);
    expect(silenceSeconds("2026-12-08T17:32:07.999Z", "2026-12-08T17:31:37.000Z")).toBe(30);
  });

  it("never negative; null when a time is missing or isn't one", () => {
    expect(silenceSeconds("2026-12-08T17:31:30.000Z", "2026-12-08T17:31:37.000Z")).toBe(0);
    expect(silenceSeconds(null, "2026-12-08T17:31:37.000Z")).toBeNull();
    expect(silenceSeconds("2026-12-08T17:31:37.000Z", "soon")).toBeNull();
  });
});

describe("spendLine: the entry + bids line, only when it adds up to the server's spend", () => {
  const LADDER = [200, 300, 500, 800, 1000, 1500, 2000, 2500, 3000, 4000];

  it("entry and the first K ladder fees (a player's bid numbers run 1…K)", () => {
    expect(
      spendLine({ entryFeeSantim: 1000, ladderSantim: LADDER, bidsUsed: 5, spentSantim: 3800 }),
    ).toEqual({ entrySantim: 1000, feesSantim: [200, 300, 500, 800, 1000] });
  });

  it("no line when it would contradict the server's figure, or without bids or an entry fee", () => {
    const base = { entryFeeSantim: 1000, ladderSantim: LADDER };
    expect(spendLine({ ...base, bidsUsed: 5, spentSantim: 3900 })).toBeNull();
    expect(spendLine({ ...base, bidsUsed: 11, spentSantim: 3800 })).toBeNull();
    expect(spendLine({ ...base, bidsUsed: null, spentSantim: 3800 })).toBeNull();
    expect(spendLine({ ...base, bidsUsed: 5, spentSantim: null })).toBeNull();
    expect(
      spendLine({ entryFeeSantim: 0, ladderSantim: LADDER, bidsUsed: 2, spentSantim: 500 }),
    ).toBeNull();
  });
});

describe("rowFee: a log row's fee, core-ts feeFor", () => {
  const LADDER = [200, 300, 500, 800, 1000, 1500, 2000, 2500, 3000, 4000];
  it("the ladder's fee for the bidder's own bid number (1…K)", () => {
    expect(rowFee(1, LADDER)).toBe(200);
    expect(rowFee(6, LADDER)).toBe(1500);
    expect(rowFee(10, LADDER)).toBe(4000);
  });
  it("no amount past the ladder, for a bad number or a ladder core-ts refuses (never a throw)", () => {
    expect(rowFee(11, LADDER)).toBeUndefined();
    expect(rowFee(0, LADDER)).toBeUndefined();
    expect(rowFee(1.5, LADDER)).toBeUndefined();
    expect(rowFee(1, [])).toBeUndefined();
  });
});

describe("lockedAt: when the log was locked", () => {
  it("closedAt; endedAt for a cancelled drop; null for one that never started", () => {
    expect(lockedAt(RESULT)).toBe(RESULT.closedAt);
    expect(lockedAt({ ...RESULT, closedAt: null, endedAt: "2026-12-08T18:00:00.000Z" })).toBe(
      "2026-12-08T18:00:00.000Z",
    );
    expect(lockedAt({ ...RESULT, closedAt: null, endedAt: null })).toBeNull();
  });
});

describe("moreWinners: 3 others, newest first", () => {
  it("leaves this drop out and keeps the list's order", () => {
    const w = (dropId: string) => ({ dropId }) as Schemas["Winner"];
    expect(moreWinners([w("a"), w("this"), w("b"), w("c"), w("d")], "this")).toEqual([
      w("a"),
      w("b"),
      w("c"),
    ]);
    expect(moreWinners(undefined, "this")).toEqual([]);
  });
});
