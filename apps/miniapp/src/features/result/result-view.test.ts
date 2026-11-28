import type { Schemas } from "@drop/api";
import { describe, expect, it } from "vitest";
import { bidSpendSantim, resultView as viewOf } from "./result-view";

/** A result as its own drop status reports it. */
const resultView = (
  result: Schemas["DropResult"] | null,
  status: Schemas["DropStatus"] = result?.status ?? "LIVE",
) => viewOf(result, status);

type Result = Schemas["DropResult"];
type Status = Result["status"];

const result = (overrides: Partial<Result>): Result => ({
  dropId: "d0000000-0000-4000-8000-0000000000d2",
  code: "DR-0AM02",
  status: "AWARDED",
  winnerHandle: "Abel_77",
  closedAt: "2026-11-21T18:11:00.000Z",
  endedAt: "2026-11-21T18:11:00.000Z",
  totalBids: 412,
  finalHash: "0".repeat(64),
  winningBid: { seq: 412, handle: "Abel_77", acceptedAt: "2026-11-21T18:10:30.000Z" },
  bidderCount: 133,
  winnerBidsUsed: 6,
  winnerSpentSantim: 6300, // ETB 20 + the first six fees (2 + 3 + 5 + 8 + 10 + 15)
  winnerPhoneMask: null,
  cancelReason: null,
  refundedSantim: null,
  mine: null,
  ...overrides,
});
const mine = (won: boolean) => ({ won, bidsUsed: 2, spentSantim: 1500 });

describe("resultView: the server's status and mine.won → G4's variants (F29a D1)", () => {
  it("maps every status", () => {
    const table: Record<Status, ReturnType<typeof resultView>["kind"]> = {
      POSTPONED: "cancelled", // the owner, 28 Nov 2026: the cancelled-style view with its refund
      AWARDED: "lost",
      NO_WINNER: "noWinner",
      FULFILLED: "lost",
      FORFEITED: "lost",
      CANCELLED: "cancelled",
    };
    for (const [status, kind] of Object.entries(table) as [Status, string][]) {
      expect({ status, kind: resultView(result({ status })).kind }).toEqual({ status, kind });
    }
  });

  it("won only from mine.won: claim while AWARDED, the prize's status once it is delivered or forfeited", () => {
    expect(resultView(result({ mine: mine(true) }))).toEqual({
      kind: "won",
      next: "claim",
      forfeited: false,
    });
    expect(resultView(result({ status: "FULFILLED", mine: mine(true) }))).toEqual({
      kind: "won",
      next: "status",
      forfeited: false,
    });
    expect(resultView(result({ status: "FORFEITED", mine: mine(true) }))).toEqual({
      kind: "won",
      next: "status",
      forfeited: true,
    });
  });

  it("never reads the handle: the user's own handle as winner without mine.won is a loss, another's with it a win", () => {
    expect(resultView(result({ winnerHandle: "Selam_42", mine: mine(false) }))).toEqual({
      kind: "lost",
      winnerHandle: "Selam_42",
      forfeited: false,
    });
    expect(resultView(result({ winnerHandle: "Abel_77", mine: mine(true) })).kind).toBe("won");
    // A spectator (no mine) never sees a win.
    expect(resultView(result({ winnerHandle: "Selam_42", mine: null })).kind).toBe("lost");
  });

  it("FORFEITED: the lost view knows the prize wasn't claimed in time (no line until its wording is approved)", () => {
    expect(resultView(result({ status: "FORFEITED", mine: mine(false) }))).toEqual({
      kind: "lost",
      winnerHandle: "Abel_77",
      forfeited: true,
    });
  });

  it("NO_WINNER carries no refund, whatever the API sends beside it (O7)", () => {
    const view = resultView(
      result({ status: "NO_WINNER", winnerHandle: null, refundedSantim: 1000 }),
    );
    expect(view).toEqual({ kind: "noWinner" });
  });

  it("an ended drop with no winner's handle is D4, whatever its status says", () => {
    for (const status of ["AWARDED", "FULFILLED", "FORFEITED"] as const) {
      expect(resultView(result({ status, winnerHandle: null })).kind).toBe("noWinner");
    }
  });

  it("cancelled carries the reason and the refund as the API sends them; postponed its refund", () => {
    expect(
      resultView(
        result({
          status: "CANCELLED",
          winnerHandle: null,
          cancelReason: "Product problem",
          refundedSantim: 1500,
        }),
      ),
    ).toEqual({
      kind: "cancelled",
      reason: "Product problem",
      refundedSantim: 1500,
      postponed: false,
    });
    expect(resultView(result({ status: "CANCELLED", winnerHandle: null }))).toEqual({
      kind: "cancelled",
      reason: null,
      refundedSantim: null,
      postponed: false,
    });
    // POSTPONED (until B25: the funding gate): the cancelled-style view, its refund, no reason (the owner, 28 Nov).
    expect(
      resultView(
        result({
          status: "POSTPONED",
          winnerHandle: null,
          cancelReason: "x",
          refundedSantim: 1000,
        }),
      ),
    ).toEqual({ kind: "cancelled", reason: null, refundedSantim: 1000, postponed: true });
  });

  it("no result yet (409, 0.12.0): the drop's status says whether it runs (copy, link, re-read); scheduled doesn't", () => {
    const running = (status: Schemas["DropStatus"]) => resultView(null, status);
    expect(running("LIVE")).toEqual({
      kind: "pending",
      polling: true,
      paused: false,
      ended: false,
    });
    expect(running("PAUSED")).toEqual({
      kind: "pending",
      polling: true,
      paused: true,
      ended: false,
    });
    for (const status of ["SCHEDULED", "DRAFT", "POSTPONED"] as const) {
      expect(running(status)).toEqual({
        kind: "pending",
        polling: false,
        paused: false,
        ended: false,
      });
    }
    // Over, the result not settled yet (CLOSED), or ended between the two reads: "Drop ended · result coming", asked
    // again (plan D8).
    for (const status of ["CLOSED", "AWARDED"] as const) {
      expect(running(status)).toEqual({
        kind: "pending",
        polling: true,
        paused: false,
        ended: true,
      });
    }
  });

  it("bidSpendSantim: the spend less the entry, both the server's; an inconsistent pair is null, never clamped (M3)", () => {
    expect(bidSpendSantim(1500, 1000)).toBe(500); // ETB 10 entry + 2 + 3 (golden fee ladder row 2)
    expect(bidSpendSantim(1000, 1000)).toBe(0); // joined, never bid
    expect(bidSpendSantim(500, 1000)).toBeNull(); // an entry other than the drop's fee: not shown as ETB 0
  });
});
