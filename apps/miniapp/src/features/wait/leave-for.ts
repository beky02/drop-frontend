// Where the waiting room sends the user once the drop isn't waiting for its start any more (plan D3).
import type { Schemas } from "@drop/api";
import type { DropEnd, Snapshot } from "@drop/live";

export interface WaitingDrop {
  /** The socket's status when it has a snapshot, else `GET /drops/{id}`'s; `null` before either answered. */
  status: Snapshot["status"] | Schemas["DropStatus"] | null;
  /** The socket's `closed`, `cancelled` or `postponed`, which decides before the status it may not have moved yet. */
  end: DropEnd | null;
}

/** The page to replace the waiting room with, or `null` while the drop is still to start. */
export function waitLeaveFor({ status, end }: WaitingDrop, dropId: string): string | null {
  const result = `/drop/result/?id=${dropId}`;
  const detail = `/drop/?id=${dropId}`;
  switch (end?.type) {
    case "closed":
    case "cancelled":
      return result;
    case "postponed":
      return detail;
  }
  switch (status) {
    case "LIVE":
    case "PAUSED":
      return `/drop/live/?id=${dropId}`;
    case "CLOSED":
    case "AWARDED":
    case "NO_WINNER":
    case "FULFILLED":
    case "FORFEITED":
    case "CANCELLED":
      return result;
    case "POSTPONED":
      return detail;
    case "SCHEDULED":
    case "DRAFT":
    case null:
      return null;
  }
}
