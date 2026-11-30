// The bids the mock accepts, and the deadline each one moves.
import { newDeadline } from "@drop/core-ts";
import type { components } from "../../../schema";

type S = components["schemas"];

export const createStore = () => ({});

/** None: a bid's `bidId` is its receipt's (join/store.ts `receiptIdOf`, F51). */
export const createCounters = () => ({});

/**
 * The deadline after an accepted bid, through core-ts `newDeadline` (F25b, live-clock L4: one source for the reset of
 * the phase the elapsed time is in, the drop's five phases included): max(current, now + that reset), with no safety
 * stop (the V2 rule, contract 0.13.0, B26: every drop ends on its bids). A stand-in for the engine (pauses ignored).
 * The mock doesn't refuse a late bid itself (a scenario does), so a deadline already passed counts as now: the bid's
 * reset from now, as before, never `newDeadline`'s TOO_LATE error.
 */
export function deadlineAfterBid(drop: S["DropDetail"], now: Date): string {
  const nowMs = now.getTime();
  const current = drop.deadlineAt ? Date.parse(drop.deadlineAt) : nowMs;
  const { deadlineMs } = newDeadline({
    startedAtMs: Date.parse(drop.startAt),
    pausedTotalMs: 0,
    nowMs,
    currentDeadlineMs: Math.max(current, nowMs + 1),
    phases: drop.phases,
  });
  return new Date(deadlineMs).toISOString();
}
