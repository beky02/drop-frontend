// B1's readiness card (F07a D6), C5's "covers N of M" (F29b D4): what the rest of the drop can still cost against the
// balance, from core-ts only.
import { cumulativeSpend } from "@drop/core-ts";

export interface ReadinessInput {
  /** The drop's ladder and entry fee (the snapshot's, else `GET /drops/{id}`). */
  ladderSantim: readonly number[];
  entryFeeSantim: number;
  /** The user's state in the drop: entry fee + bid fees paid (`you`, else `GET /drops/{id}/me`), and bids used. */
  spentSantim: number;
  bidsUsed: number;
  /** The DROP balance (`you`, else `GET /wallet`). */
  balanceSantim: number;
  /** The most bids a player may place (`maxBids`, 0.13.14: snapshot, `you`, MyDropState); the ladder's length without it. */
  maxBids?: number;
}

export interface Readiness {
  /** Bids still to place: `maxBids` (else the ladder's length) minus those used. */
  readonly total: number;
  /** How many of them, in order, the balance pays for. */
  readonly covered: number;
  /** What those bids cost: the most the rest of the drop can cost. */
  readonly remainingSantim: number;
  /** What the balance lacks for all of them; 0 when it covers them. */
  readonly neededSantim: number;
  readonly balanceSantim: number;
}

function assertSantim(name: string, value: number) {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative integer, got ${value}`);
  }
}

/**
 * The card's numbers: every bid is paid from the balance (ADR-F09). `null` when the server's spend isn't the ladder's
 * running total for the bids used (more than the drop can cost, a pre-join answer): no card rather than a made-up
 * number. Input the contract doesn't allow throws `RangeError`, as core-ts does.
 */
export function readiness({
  ladderSantim,
  entryFeeSantim,
  spentSantim,
  bidsUsed,
  balanceSantim,
  maxBids = ladderSantim.length,
}: ReadinessInput): Readiness | null {
  assertSantim("spentSantim", spentSantim);
  assertSantim("balanceSantim", balanceSantim);
  // What the bids so far cost on the ladder (core-ts's running total), so the next k cost the difference. The server's
  // spend must be that total (the entry, before any bid), or its count and its amounts would disagree (money M2).
  const sofar = cumulativeSpend({ bidsUsed, entryFeeSantim, ladderSantim });
  if (spentSantim !== sofar) return null;
  // The server's count: more bids than the ladder has fees, or fewer than already placed, adds up to nothing.
  if (!Number.isSafeInteger(maxBids) || maxBids > ladderSantim.length || maxBids < bidsUsed) {
    return null;
  }
  const remainingSantim =
    cumulativeSpend({ bidsUsed: maxBids, entryFeeSantim, ladderSantim }) - spentSantim;
  const total = maxBids - bidsUsed;
  let covered = 0;
  while (
    covered < total &&
    cumulativeSpend({ bidsUsed: bidsUsed + covered + 1, entryFeeSantim, ladderSantim }) - sofar <=
      balanceSantim
  ) {
    covered += 1;
  }
  return {
    total,
    covered,
    remainingSantim,
    neededSantim: Math.max(0, remainingSantim - balanceSantim),
    balanceSantim,
  };
}
