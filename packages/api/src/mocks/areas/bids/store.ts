// The bids the mock accepts, and the deadline each one moves.
import type { components } from "../../../schema";

type S = components["schemas"];

export const createStore = () => ({});

/** The bids accepted so far (their `bidId`s). */
export const createCounters = () => ({ bid: 0 });

/**
 * The deadline after an accepted bid: max(current, now + the reset of the phase for the elapsed time), capped
 * at the safety stop. A stand-in for the engine (pauses ignored); core-ts owns the real maths (F02 follow-up).
 */
export function deadlineAfterBid(drop: S["DropDetail"], now: Date): string {
  const start = Date.parse(drop.startAt);
  const elapsedS = Math.floor((now.getTime() - start) / 1000);
  const phase = [...drop.phases].reverse().find((p) => p.fromS <= elapsedS) ?? drop.phases[0];
  const current = drop.deadlineAt ? Date.parse(drop.deadlineAt) : 0;
  const reset = now.getTime() + (phase?.resetS ?? 0) * 1000;
  const hardStop = start + drop.maxDurationS * 1000;
  return new Date(Math.min(Math.max(current, reset), hardStop)).toISOString();
}
