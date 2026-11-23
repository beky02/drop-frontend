// B1's readiness card (plan D6): what the rest of the drop can still cost against the balance, from core-ts only.
import { cumulativeSpend, maxSpend } from "@drop/core-ts";

export interface ReadinessInput {
  /** The drop's ladder and entry fee (the snapshot's, else `GET /drops/{id}`). */
  ladderSantim: readonly number[];
  entryFeeSantim: number;
  /** The user's state in the drop: entry fee + bid fees paid (`you`, else `GET /drops/{id}/me`), and bids used. */
  spentSantim: number;
  bidsUsed: number;
  /** The DROP balance (`you`, else `GET /wallet`). */
  balanceSantim: number;
}

export interface Readiness {
  /** Bids still to place: the ladder's length minus those used. */
  readonly total: number;
  /** How many of them, in order, the balance pays for. */
  readonly covered: number;
  /** `maxSpend − spent`: the most the rest of the drop can cost. */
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
 * The card's numbers. Worst case: every bid paid from the balance (a free bid only makes the drop cheaper). `null` when
 * the server's spend isn't the ladder's running total for the bids used (more than the drop can cost, a pre-join
 * answer, free bids already used): no card rather than a made-up number. Input the contract doesn't allow throws
 * `RangeError`, as core-ts does.
 */
export function readiness({
  ladderSantim,
  entryFeeSantim,
  spentSantim,
  bidsUsed,
  balanceSantim,
}: ReadinessInput): Readiness | null {
  assertSantim("spentSantim", spentSantim);
  assertSantim("balanceSantim", balanceSantim);
  // What the bids so far cost on the ladder (core-ts's running total), so the next k cost the difference. The card is
  // for a drop not yet played with free bids: the server's spend must be that total (the entry, before any bid), or
  // its count and its amounts would disagree (money M2).
  const sofar = cumulativeSpend({ bidsUsed, entryFeeSantim, ladderSantim });
  if (spentSantim !== sofar) return null;
  const remainingSantim = maxSpend(entryFeeSantim, ladderSantim) - spentSantim;
  const total = ladderSantim.length - bidsUsed;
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
