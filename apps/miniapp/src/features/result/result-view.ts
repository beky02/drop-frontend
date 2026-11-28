import type { Schemas } from "@drop/api";

/** Which of G4's variants a result is (F29a plan D1), or not one yet. */
export type ResultView =
  /**
   * D1. `claim` while the prize waits to be claimed (AWARDED); `status` once it was delivered or forfeited.
   * `forfeited`: the prize wasn't claimed in time (its line waits for the owner's wording, F29a D2).
   */
  | { kind: "won"; next: "claim" | "status"; forfeited: boolean }
  /** G4 lost: someone else took it home. */
  | { kind: "lost"; winnerHandle: string; forfeited: boolean }
  /**
   * D3: the admin's public reason and the caller's refund, as the API sends them (either may be null). `postponed`: a
   * POSTPONED result (the funding gate, until B25): the same view, its refund, never a reason (the owner, 28 Nov 2026).
   */
  | { kind: "cancelled"; reason: string | null; refundedSantim: number | null; postponed: boolean }
  /** D4: nobody bid. No refund (O7). */
  | { kind: "noWinner" }
  /**
   * Not decided yet. `running`: live, paused or over, so the answer is minutes or seconds away; `paused`: the drop is;
   * `ended`: the drop is over and its result not settled yet (CLOSED, or ended between the two reads; plan D8).
   */
  | { kind: "pending"; running: boolean; paused: boolean; ended: boolean };

/**
 * The result screen for the server's answer. A win is the server's `mine.won` only, never a comparison of
 * `winnerHandle` with the user's handle (F08a AC 2). An ended drop without a winner's handle is D4 whatever its status.
 * `result` is null while the drop isn't over (409 INVALID_STATE): then the drop's own status says whether it is
 * running. A drop that says it is over while its result said not yet ended in between: running, so the screen asks
 * again.
 */
export function resultView(
  result: Schemas["DropResult"] | null,
  dropStatus: Schemas["DropStatus"],
): ResultView {
  if (result === null) {
    const running =
      dropStatus !== "SCHEDULED" && dropStatus !== "DRAFT" && dropStatus !== "POSTPONED";
    return {
      kind: "pending",
      running,
      paused: dropStatus === "PAUSED",
      ended: running && dropStatus !== "LIVE" && dropStatus !== "PAUSED",
    };
  }
  switch (result.status) {
    case "CANCELLED":
      return {
        kind: "cancelled",
        reason: result.cancelReason ?? null,
        refundedSantim: result.refundedSantim ?? null,
        postponed: false,
      };
    case "POSTPONED":
      return {
        kind: "cancelled",
        reason: null,
        refundedSantim: result.refundedSantim ?? null,
        postponed: true,
      };
    case "NO_WINNER":
      return { kind: "noWinner" };
    case "AWARDED":
    case "FULFILLED":
    case "FORFEITED": {
      const forfeited = result.status === "FORFEITED";
      if (result.mine?.won === true) {
        return { kind: "won", next: result.status === "AWARDED" ? "claim" : "status", forfeited };
      }
      const winnerHandle = result.winnerHandle ?? null;
      return winnerHandle === null
        ? { kind: "noWinner" }
        : { kind: "lost", winnerHandle, forfeited };
    }
  }
}
