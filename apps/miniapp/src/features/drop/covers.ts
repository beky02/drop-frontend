// The balance line's count (F90 plan D1): how many of the drop's bids, in order, the balance pays for once the entry is
// paid, capped at the ladder's length. The waiting room's "covers N of M" (`readiness`, core-ts `cumulativeSpend`) before
// the join: nothing spent yet, the entry taken off the balance.
import type { Schemas } from "@drop/api";
import { readiness } from "../wait/readiness";

type Terms = Pick<Schemas["DropDetail"], "entryFeeSantim" | "ladderSantim">;

/** The bids `balanceSantim` covers after the entry; `null` when it can't pay the entry (then no line). */
export function bidsCovered(drop: Terms, balanceSantim: number): number | null {
  const { entryFeeSantim, ladderSantim } = drop;
  if (balanceSantim < entryFeeSantim) return null;
  const ready = readiness({
    ladderSantim,
    entryFeeSantim,
    spentSantim: entryFeeSantim,
    bidsUsed: 0,
    balanceSantim: balanceSantim - entryFeeSantim,
  });
  return ready?.covered ?? null;
}
