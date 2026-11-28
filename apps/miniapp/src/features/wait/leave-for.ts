// Where the waiting room sends the user once the drop isn't waiting for its start any more (F07a D3). F29b D2: a
// postpone without a new start (the funding gate, before B25) goes to the result, which shows the refund; a V2 postpone
// (`moved`, a new start) ends nothing and stays. Every link by the drop's code when it has one (D2a).
import type { Schemas } from "@drop/api";
import type { DropEnd, Snapshot } from "@drop/live";
import { dropHref } from "../../lib/links";

export interface WaitingDrop {
  /** The socket's status when it has a snapshot, else `GET /drops/{id}`'s; `null` before either answered. */
  status: Snapshot["status"] | Schemas["DropStatus"] | null;
  /** The socket's `closed`, `cancelled` or `postponed`, which decides before the status it may not have moved yet. */
  end: DropEnd | null;
}

/** The page to replace the waiting room with, or `null` while the drop is still to start (or has no link). */
export function waitLeaveFor(
  { status, end }: WaitingDrop,
  drop: { id: string; code?: string | null },
): string | null {
  const result = dropHref("/drop/result", drop);
  switch (end?.type) {
    case "closed":
    case "cancelled":
    case "postponed":
      return result;
  }
  switch (status) {
    case "LIVE":
    case "PAUSED":
      return dropHref("/drop/live", drop);
    case "CLOSED":
    case "AWARDED":
    case "NO_WINNER":
    case "FULFILLED":
    case "FORFEITED":
    case "CANCELLED":
    case "POSTPONED":
      return result;
    case "SCHEDULED":
    case "DRAFT":
    case null:
      return null;
  }
}
