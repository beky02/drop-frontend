// G5's end note (F31a plan D5): the reset of the phase the winning bid was in, from core-ts over the drop's phases —
// "No one bid in the 30 seconds after this". The drop's detail carries its phases and its start, not its pauses: a pause
// before the winning bid would put the bid in a later phase than this reads (plan D5's caveat; the drop's own reset
// stays the rule, not closedAt − acceptedAt, which a pause after the bid would stretch).
import { resetSeconds, type Phase } from "@drop/core-ts";

/** The winning bid's phase reset in seconds, or null when the times aren't dates or the drop has no phases. */
export function winningResetSeconds(
  startAt: string,
  acceptedAt: string,
  phases: readonly Phase[],
): number | null {
  const startMs = Date.parse(startAt);
  const bidMs = Date.parse(acceptedAt);
  if (!Number.isFinite(startMs) || !Number.isFinite(bidMs) || phases.length === 0) return null;
  return resetSeconds(Math.max(0, bidMs - startMs), phases);
}
