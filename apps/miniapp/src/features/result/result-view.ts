import type { Schemas } from "@drop/api";

/** Which of D1–D4 a result is (design-spec §4), or not one yet. */
export type ResultView =
  /** D1. `claim` while the prize waits to be claimed; `status` once it was delivered or forfeited. */
  | { kind: "won"; next: "claim" | "status" }
  /** D2: someone else took it home. */
  | { kind: "lost"; winnerHandle: string }
  /** D3: the admin's public reason and the caller's refund, as the API sends them (either may be null). */
  | { kind: "cancelled"; reason: string | null; refundedSantim: number | null }
  /** D3's variant: the drop never ran (the funding gate); entry fees came back. */
  | { kind: "postponed"; refundedSantim: number | null }
  /** D4: nobody bid. */
  | { kind: "noWinner" }
  /** Not decided yet. `running`: live or paused, so the answer is minutes or seconds away (plan D3). */
  | { kind: "pending"; running: boolean };

/**
 * The result screen for the server's answer (plan D2). A win is the server's `mine.won` only, never a comparison of
 * `winnerHandle` with the user's handle (F08a AC 2). An ended drop without a winner's handle is D4 whatever its status.
 * `result` is null while the drop isn't over (409 INVALID_STATE, contract 0.12.0): then the drop's own status says
 * whether it is running. A drop that says it is over while its result said not yet ended in between: running, so the
 * screen asks again.
 */
export function resultView(
  result: Schemas["DropResult"] | null,
  dropStatus: Schemas["DropStatus"],
): ResultView {
  if (result === null) {
    return {
      kind: "pending",
      running: dropStatus !== "SCHEDULED" && dropStatus !== "DRAFT" && dropStatus !== "POSTPONED",
    };
  }
  switch (result.status) {
    case "CANCELLED":
      return {
        kind: "cancelled",
        reason: result.cancelReason ?? null,
        refundedSantim: result.refundedSantim ?? null,
      };
    case "POSTPONED":
      return { kind: "postponed", refundedSantim: result.refundedSantim ?? null };
    case "NO_WINNER":
      return { kind: "noWinner" };
    case "AWARDED":
    case "FULFILLED":
    case "FORFEITED": {
      if (result.mine?.won === true) {
        const ended = result.status === "FULFILLED" || result.status === "FORFEITED";
        return { kind: "won", next: ended ? "status" : "claim" };
      }
      const winnerHandle = result.winnerHandle ?? null;
      return winnerHandle === null ? { kind: "noWinner" } : { kind: "lost", winnerHandle };
    }
  }
}
