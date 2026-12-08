// Last taps (F95 plan D8, C11, D16): the room's newest bids for a joined player, as the board's three rows — the
// bidder's handle (never a phone: `phoneMask` is not read), "(you)" on the user's own taps, and how long ago on the
// server's clock. The room's `recentBids` are newest first once the live client has folded the events in.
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

/** The newest `TAPS` rows, each with its age at `serverNowMs` (never below 0: a phone a little behind the server). */
export function lastTaps(
  rows: readonly BidRow[] | undefined,
  ownHandle: string | null,
  serverNowMs: number,
): TapRow[] {
  return (rows ?? []).slice(0, TAPS).map((row) => {
    const seconds = Math.max(0, Math.floor((serverNowMs - Date.parse(row.at)) / 1000));
    return {
      seq: row.seq,
      handle: row.handle,
      you: ownHandle !== null && row.handle === ownHandle,
      ago: seconds < 60 ? { unit: "s", n: seconds } : { unit: "m", n: Math.floor(seconds / 60) },
    };
  });
}
