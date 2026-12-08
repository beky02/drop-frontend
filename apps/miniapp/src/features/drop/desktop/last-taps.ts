// Last taps (F95 plan D8, C11, D16): the room's newest bids for a joined player, as the board's three rows — the
// bidder's handle (never a phone: `phoneMask` is not read), "(you)" on the user's own taps, and how long ago on the
// server's clock. The room's `recentBids` are newest first once the live client has folded the events in.
import { agoParts } from "@drop/core-ts";
import type { BidRow } from "@drop/live";

export interface TapRow {
  /** The bid's `seq`: unique in the drop. */
  seq: number;
  handle: string;
  /** The user's own tap (`Me.handle`). */
  you: boolean;
  /** Seconds under a minute, else whole minutes. */
  ago: { unit: "s"; n: number } | { unit: "m"; n: number };
}

/** The board's three rows. */
export const TAPS = 3;

/**
 * The newest `TAPS` rows, each with its age on the server's clock: core-ts `agoParts` (rule 4, the room feed's own
 * rounding: down, never below 0), seconds under a minute, else whole minutes.
 */
export function lastTaps(
  rows: readonly BidRow[] | undefined,
  ownHandle: string | null,
  clock: { clientNowMs: number; serverOffsetMs: number },
): TapRow[] {
  return (rows ?? []).slice(0, TAPS).map((row) => {
    const { minutes, seconds } = agoParts({ atMs: Date.parse(row.at), ...clock });
    return {
      seq: row.seq,
      handle: row.handle,
      you: ownHandle !== null && row.handle === ownHandle,
      ago: minutes === 0 ? { unit: "s", n: seconds } : { unit: "m", n: minutes },
    };
  });
}
