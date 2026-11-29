// Kept for F34 (per-drop verification: the day's hash), unused since F31a removed V1's per-drop log (review Q9).
import type { DailyRoot, Schemas } from "@drop/api";
import { addisDay } from "../../lib/addis-date";

type Result = Schemas["DropResult"];

// Moved to lib (F34c review Q6: I5 reads it too); still exported here for its callers.
export { addisDay };

/**
 * When the drop ended (0.13.9's `endedAt`: its close, or a cancel after its start, request 017); null for a drop with no
 * chain (POSTPONED, cancelled before its start). A server older than 0.13.9 sends no `endedAt` (deploy order: server
 * first), so its close then — the one place this fallback lives (F36 removes it).
 */
export function endedAtOf(result: Result): string | null {
  return result.endedAt ?? result.closedAt;
}

/** The day whose root holds this drop: the Addis day it ended (`endedAtOf`), or null without one. */
export function dayOf(result: Result): string | null {
  const ended = endedAtOf(result);
  return ended ? addisDay(ended) : null;
}

/**
 * Whether the published day lists this drop with this final hash (plan D3: a membership check, not a recompute; the
 * verifiers do the real check).
 */
export function rootState(root: DailyRoot, result: Result): "found" | "missing" {
  return root.drops.some(
    (drop) => drop.dropId === result.dropId && drop.finalHash === result.finalHash,
  )
    ? "found"
    : "missing";
}

/**
 * What a drop's log can show: `notOver` (the result answered 409, the drop runs: the log so far), `neverStarted` (no
 * chain: POSTPONED, cancelled before its start), or `ended` with its final hash.
 */
export function logState(result: Result | null): "notOver" | "neverStarted" | "ended" {
  if (result === null) return "notOver";
  return result.finalHash === null ? "neverStarted" : "ended";
}
