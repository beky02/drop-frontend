// G5's end note (F31a plan D5): the reset of the phase the winning bid was in, from core-ts over the drop's phases —
// "No one bid in the 30 seconds after this". The drop's detail carries its phases and its scheduled start, not its pauses
// nor when the engine really started: a pause before the winning bid, or a late start, would put the bid in a later
// phase than this reads (plan D5's caveat; review L1). So the note is shown only when the drop's real silence after the
// bid (`closedAt − acceptedAt`, which a pause only stretches) is at least the reset it states: never a silence that
// didn't happen. The drop's own reset stays the number, not that silence.
import { resetSeconds, type Phase } from "@drop/core-ts";

export interface WinningBidTimes {
  /** The drop's scheduled start (`DropDetail.startAt`). */
  startAt: string;
  /** The winning bid (`PublicBid.acceptedAt`). */
  acceptedAt: string;
  /** When the drop closed (`DropResult.closedAt`); null: not known, no note. */
  closedAt: string | null;
  phases: readonly Phase[];
}

/**
 * The winning bid's phase reset in seconds, or null: the times aren't dates, the drop has no phases or no close, or the
 * silence after the bid is shorter than that reset (the phase read is off).
 */
export function winningResetSeconds({
  startAt,
  acceptedAt,
  closedAt,
  phases,
}: WinningBidTimes): number | null {
  const startMs = Date.parse(startAt);
  const bidMs = Date.parse(acceptedAt);
  const closedMs = closedAt === null ? Number.NaN : Date.parse(closedAt);
  if (![startMs, bidMs, closedMs].every(Number.isFinite) || phases.length === 0) return null;
  const seconds = resetSeconds(Math.max(0, bidMs - startMs), phases);
  return seconds * 1000 <= closedMs - bidMs ? seconds : null;
}
