// Where the waiting room sends the user once the drop isn't waiting for its start any more (F07a D3). A postpone
// (`moved`, a new start; 0.13.34: always, no funding gate) ends nothing and stays; a drop the gate postponed before it
// reads POSTPONED and goes to the result, which shows its refund. Every link by the drop's code when it has one (D2a).
import type { Schemas } from "@drop/api";
import type { DropEnd, Snapshot } from "@drop/live";
import { dropHref } from "../../lib/links";

export interface WaitingDrop {
  /** The socket's status when it has a snapshot, else `GET /drops/{id}`'s; `null` before either answered. */
  status: Snapshot["status"] | Schemas["DropStatus"] | null;
  /** The socket's `closed` or `cancelled`, which decides before the status it may not have moved yet. */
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
