// Fee ladder maths (PRD §4.2, TDD §5.5), the same rules as drop-backend's app/core/fees.py and the golden
// fee_ladder_cases.csv / ladder_validation_cases.csv. Integer santim in and out.
import { assertIntegers, assertNonNegativeInteger, assertSafeInteger } from "./guards";

/**
 * The ladder guardrails, from ladder_validation_cases.csv's comment: 1–10 bids, each fee ETB 1–50,
 * non-decreasing, each step at most 1.7×, entry ETB 0–50, entry + ladder at most ETB 200.
 */
export const LADDER_RULES = {
  maxBids: 10,
  minFeeSantim: 100,
  maxFeeSantim: 5000,
  /** A step may be at most 17/10 of the fee before it (compared in integers). */
  maxStepTenths: 17,
  maxEntryFeeSantim: 5000,
  maxTotalSantim: 20000,
} as const;

/** `"OK"` or the first guardrail the ladder breaks (the backend's codes, ladder_validation_cases.csv). */
export type LadderCheck =
  | "OK"
  | "LADDER_LENGTH"
  | "FEE_NOT_POSITIVE"
  | "FEE_ABOVE_50"
  | "NOT_NON_DECREASING"
  | "STEP_ABOVE_1_7X"
  | "ENTRY_OUT_OF_RANGE"
  | "TOTAL_ABOVE_200";

/** A ladder to charge from: non-empty, every fee a non-negative integer (validateLadder judges the rest). */
function assertLadder(ladderSantim: readonly number[]): void {
  if (ladderSantim.length === 0) throw new RangeError("ladderSantim must not be empty");
  ladderSantim.forEach((fee, index) => assertNonNegativeInteger(`ladderSantim[${index}]`, fee));
}

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);

/** The fee of bid number `bidNumber` (1 = the first bid), or `null` past the last bid. */
export function feeFor(bidNumber: number, ladderSantim: readonly number[]): number | null {
  assertSafeInteger("bidNumber", bidNumber);
  if (bidNumber < 1) throw new RangeError(`bidNumber must be ≥ 1, got ${bidNumber}`);
  assertLadder(ladderSantim);
  return ladderSantim[bidNumber - 1] ?? null;
}

/** The fee of the next bid after `bidsUsed` bids, or `null` when all are used. */
export function nextFee(bidsUsed: number, ladderSantim: readonly number[]): number | null {
  assertNonNegativeInteger("bidsUsed", bidsUsed);
  return feeFor(bidsUsed + 1, ladderSantim);
}

/**
 * Entry fee plus the first `bidsUsed` ladder fees: what a drop costs after that many paid bids (the A3 fee
 * table's totals). The live room's actual spend is the server's `spent` — a free-token bid costs less.
 */
export function cumulativeSpend({
  bidsUsed,
  entryFeeSantim,
  ladderSantim,
}: {
  bidsUsed: number;
  entryFeeSantim: number;
  ladderSantim: readonly number[];
}): number {
  assertNonNegativeInteger("bidsUsed", bidsUsed);
  assertNonNegativeInteger("entryFeeSantim", entryFeeSantim);
  assertLadder(ladderSantim);
  if (bidsUsed > ladderSantim.length) {
    throw new RangeError(
      `bidsUsed ${bidsUsed} is more than the ladder's ${ladderSantim.length} bids`,
    );
  }
  return entryFeeSantim + sum(ladderSantim.slice(0, bidsUsed));
}

/** The most a drop can cost: entry + every ladder fee (design-spec §1: "ETB 168" for the default drop). */
export function maxSpend(entryFeeSantim: number, ladderSantim: readonly number[]): number {
  return cumulativeSpend({ bidsUsed: ladderSantim.length, entryFeeSantim, ladderSantim });
}

/**
 * The first guardrail a ladder breaks, checked in this order, each over the whole ladder: length, fee too low
 * (below ETB 1), fee above ETB 50, decreasing, a step above 1.7×, entry out of range, total above ETB 200. The
 * golden rows fix only part of the order (both fee checks before the step check, the fee cap before the total);
 * the rest is ours. It returns a code for out-of-range values and throws only on non-integers. The server decides
 * (`422 LADDER_INVALID`); this previews.
 */
export function validateLadder(
  ladderSantim: readonly number[],
  entryFeeSantim: number,
): LadderCheck {
  assertIntegers("ladderSantim", ladderSantim);
  assertSafeInteger("entryFeeSantim", entryFeeSantim);
  const rules = LADDER_RULES;
  const steps = ladderSantim.slice(1).map((fee, i) => [ladderSantim[i]!, fee] as const);

  if (ladderSantim.length < 1 || ladderSantim.length > rules.maxBids) return "LADDER_LENGTH";
  if (ladderSantim.some((fee) => fee < rules.minFeeSantim)) return "FEE_NOT_POSITIVE";
  if (ladderSantim.some((fee) => fee > rules.maxFeeSantim)) return "FEE_ABOVE_50";
  if (steps.some(([previous, fee]) => fee < previous)) return "NOT_NON_DECREASING";
  if (steps.some(([previous, fee]) => fee * 10 > previous * rules.maxStepTenths)) {
    return "STEP_ABOVE_1_7X";
  }
  if (entryFeeSantim < 0 || entryFeeSantim > rules.maxEntryFeeSantim) return "ENTRY_OUT_OF_RANGE";
  if (entryFeeSantim + sum(ladderSantim) > rules.maxTotalSantim) return "TOTAL_ABOVE_200";
  return "OK";
}
