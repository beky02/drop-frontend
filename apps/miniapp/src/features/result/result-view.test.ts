import type { Schemas } from "@drop/api";
import { describe, expect, it } from "vitest";
import { resultView } from "./result-view";

type Result = Schemas["DropResult"];
type Status = Schemas["DropStatus"];

const result = (overrides: Partial<Result>): Result => ({
  dropId: "d0000000-0000-4000-8000-0000000000d2",
  status: "AWARDED",
  winnerHandle: "Abel_77",
  closedAt: "2026-11-21T18:11:00.000Z",
  totalBids: 412,
  finalHash: "h",
  cancelReason: null,
  refundedSantim: null,
  mine: null,
  ...overrides,
});
const mine = (won: boolean) => ({ won, bidsUsed: 2, spentSantim: 1500 });

describe("resultView: the server's status and mine.won → D1–D4 (plan D2)", () => {
  it("maps every status", () => {
    const table: Record<Status, ReturnType<typeof resultView>["kind"]> = {
      DRAFT: "pending",
      SCHEDULED: "pending",
      LIVE: "pending",
      PAUSED: "pending",
      POSTPONED: "postponed",
      CLOSED: "lost",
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

  it("won only from mine.won: claim while AWARDED (or CLOSED), the prize's status once it is delivered or forfeited", () => {
    expect(resultView(result({ mine: mine(true) }))).toEqual({ kind: "won", next: "claim" });
    expect(resultView(result({ status: "CLOSED", mine: mine(true) }))).toEqual({
      kind: "won",
      next: "claim",
    });
    for (const status of ["FULFILLED", "FORFEITED"] as const) {
      expect(resultView(result({ status, mine: mine(true) }))).toEqual({
        kind: "won",
        next: "status",
      });
    }
  });

  it("never reads the handle: the user's own handle as winner without mine.won is a loss, another's with it a win", () => {
    expect(resultView(result({ winnerHandle: "Selam_42", mine: mine(false) }))).toEqual({
      kind: "lost",
      winnerHandle: "Selam_42",
    });
    expect(resultView(result({ winnerHandle: "Abel_77", mine: mine(true) })).kind).toBe("won");
    // A spectator (no mine) never sees a win.
    expect(resultView(result({ winnerHandle: "Selam_42", mine: null })).kind).toBe("lost");
  });

  it("an ended drop with no winner's handle is D4, whatever its status says", () => {
    for (const status of ["AWARDED", "CLOSED", "FULFILLED", "FORFEITED"] as const) {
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
    ).toEqual({ kind: "cancelled", reason: "Product problem", refundedSantim: 1500 });
    expect(resultView(result({ status: "CANCELLED", winnerHandle: null }))).toEqual({
      kind: "cancelled",
      reason: null,
      refundedSantim: null,
    });
    expect(
      resultView(result({ status: "POSTPONED", winnerHandle: null, refundedSantim: 1000 })),
    ).toEqual({ kind: "postponed", refundedSantim: 1000 });
  });

  it("not final yet: live or paused is running (its copy, its link and the screen's re-read), scheduled isn't", () => {
    expect(resultView(result({ status: "LIVE", winnerHandle: null }))).toEqual({
      kind: "pending",
      running: true,
    });
    expect(resultView(result({ status: "PAUSED", winnerHandle: null }))).toEqual({
      kind: "pending",
      running: true,
    });
    expect(resultView(result({ status: "SCHEDULED", winnerHandle: null }))).toEqual({
      kind: "pending",
      running: false,
    });
  });
});
