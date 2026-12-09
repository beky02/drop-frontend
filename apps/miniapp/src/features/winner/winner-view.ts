// The Winner page's rules (F103 plan D1, D2, D5): pure functions over the server's answers, shared by the phone page and
// the desktop chunk. Nothing here is worked out that the server doesn't say: the delivery from the result's status, the
// silence from its two times, the entry + bids line only when it adds up to the server's spend.
import type { Schemas } from "@drop/api";
import { cumulativeSpend, feeFor } from "@drop/core-ts";

type Result = Schemas["DropResult"];

export type WinnerView =
  /** Not over, or over and not settled (409 → null): "The result isn't in yet"; `scheduled`: it hasn't started. */
  | { kind: "pending"; scheduled: boolean }
  /**
   * Won. `delivery`: "delivered" once the prize was handed over (FULFILLED, as the public `deliveryStatus` DELIVERED),
   * "onItsWay" while it waits (AWARDED), null for a prize not claimed in time (FORFEITED: no second step).
   */
  | { kind: "won"; delivery: "delivered" | "onItsWay" | null }
  /** Cancelled (or an old POSTPONED result: the funding gate), everyone refunded; the admin's public reason if any. */
  | { kind: "cancelled"; reason: string | null }
  /** Nobody bid. */
  | { kind: "noWinner" };

const NOT_STARTED: ReadonlySet<Schemas["DropStatus"]> = new Set([
  "SCHEDULED",
  "DRAFT",
  "POSTPONED",
]);

export function winnerView(result: Result | null, dropStatus: Schemas["DropStatus"]): WinnerView {
  if (result === null) return { kind: "pending", scheduled: NOT_STARTED.has(dropStatus) };
  switch (result.status) {
    case "CANCELLED":
      return { kind: "cancelled", reason: result.cancelReason ?? null };
    case "POSTPONED":
      // Never a reason for a POSTPONED result (the result screen's rule: the funding gate, not an admin's cancel).
      return { kind: "cancelled", reason: null };
    case "NO_WINNER":
      return { kind: "noWinner" };
    case "AWARDED":
    case "FULFILLED":
    case "FORFEITED":
      if (!result.winnerHandle) return { kind: "noWinner" };
      return {
        kind: "won",
        delivery:
          result.status === "FULFILLED"
            ? "delivered"
            : result.status === "AWARDED"
              ? "onItsWay"
              : null,
      };
  }
}

/**
 * The seconds nobody bid after the winning bid: `closedAt − acceptedAt`, rounded down (spec 5), never negative; null
 * when a time is missing or isn't one. Two server times: a pause after the bid counts, as it did for the people waiting.
 */
export function silenceSeconds(
  closedAt: string | null | undefined,
  acceptedAt: string | null | undefined,
): number | null {
  if (!closedAt || !acceptedAt) return null;
  const ms = Date.parse(closedAt) - Date.parse(acceptedAt);
  return Number.isFinite(ms) ? Math.max(0, Math.floor(ms / 1000)) : null;
}

/**
 * "ETB 10 entry + 5 bids (2, 3, 5, 8, 10)": the drop's entry and the first `bidsUsed` fees of its ladder (each player's
 * bid numbers run 1…K), only when entry + fees is the server's `winnerSpentSantim` and the entry is paid. Otherwise
 * null, no line: never a breakdown that disagrees with the figure the page shows (a free entry has no approved line).
 */
export function spendLine({
  entryFeeSantim,
  ladderSantim,
  bidsUsed,
  spentSantim,
}: {
  entryFeeSantim: number;
  ladderSantim: readonly number[];
  bidsUsed: number | null | undefined;
  spentSantim: number | null | undefined;
}): { entrySantim: number; feesSantim: number[] } | null {
  if (entryFeeSantim <= 0 || bidsUsed == null || spentSantim == null) return null;
  if (!Number.isInteger(bidsUsed) || bidsUsed < 1 || bidsUsed > ladderSantim.length) return null;
  let total: number;
  try {
    total = cumulativeSpend({ bidsUsed, entryFeeSantim, ladderSantim }); // core-ts: the golden fee ladder's maths
  } catch {
    return null; // a ladder core-ts refuses: no line rather than a broken page
  }
  return total === spentSantim
    ? { entrySantim: entryFeeSantim, feesSantim: ladderSantim.slice(0, bidsUsed) }
    : null;
}

/**
 * A log row's fee: core-ts `feeFor` (the ladder's fee for the bidder's own bid number, 1…K). Undefined, no amount,
 * for a number or ladder it refuses (never a throw in render).
 */
export function rowFee(bidNumber: number, ladderSantim: readonly number[]): number | undefined {
  try {
    return feeFor(bidNumber, ladderSantim) ?? undefined;
  } catch {
    return undefined;
  }
}

/** When the log was locked: `closedAt`, or `endedAt` for a cancelled drop (drop-backend's PM, 9 Dec); null if neither. */
export function lockedAt(result: Pick<Result, "closedAt" | "endedAt">): string | null {
  return result.closedAt ?? result.endedAt ?? null;
}

/** How many other winners the page shows (the boards' 3). */
export const MORE_WINNERS = 3;

/** The latest winners but this drop, in the list's order (newest first), at most {@link MORE_WINNERS}. */
export function moreWinners(
  items: readonly Schemas["Winner"][] | undefined,
  dropId: string,
): Schemas["Winner"][] {
  return (items ?? []).filter((winner) => winner.dropId !== dropId).slice(0, MORE_WINNERS);
}
