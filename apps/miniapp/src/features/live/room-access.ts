// Who gets the live room (F28a; F28 Access, rule 11: no watching without paying). Pure: from the server's word on the
// drop — its status, an end event, whether the socket answered with the lobby (not registered), REST's `joinOpen` —
// to null (the room, or wait for an answer) or the page to send the user to.
import type { DropEnd, Snapshot } from "@drop/live";
import { dropHref } from "../../lib/links";

export interface RoomAccessInput {
  /** The drop's status: the socket's, else REST's (a lifecycle-only sub has no snapshot); null until either says. */
  readonly status: Snapshot["status"] | null;
  /** An end event on the socket (`closed`, `cancelled`; 0.13.34: a postpone ends nothing), else null. */
  readonly end: DropEnd["type"] | null;
  /** The server answered as to someone who hasn't paid: the lobby, or (before B21) a snapshot not registered. */
  readonly notJoined: boolean;
  /** REST's `joinOpen` for a drop not joined (false: joining closed); null until it answers. */
  readonly joinOpen: boolean | null;
  readonly drop: { id: string; code?: string | null };
}

// POSTPONED: a drop the funding gate stopped before 0.13.34 (it never starts): the result, its refund, as the waiting
// room sends it (F59 review D1).
const OVER = new Set<Snapshot["status"]>([
  "CLOSED",
  "AWARDED",
  "NO_WINNER",
  "CANCELLED",
  "POSTPONED",
]);

/** Where the room sends the user, or null: the room is theirs (or the answer that decides hasn't come yet). */
export function roomExit({
  status,
  end,
  notJoined,
  joinOpen,
  drop,
}: RoomAccessInput): string | null {
  if (end === "closed" || end === "cancelled") return dropHref("/drop/result", drop);
  if (status !== null && OVER.has(status)) return dropHref("/drop/result", drop);
  if (status === "SCHEDULED") return dropHref("/drop/wait", drop);
  if (notJoined) {
    // Joining stays open while the drop is live (ADR-F10): the live join sheet; closed (paused): Detail.
    if (joinOpen === null) return null;
    return joinOpen ? dropHref("/drop", drop, { sheet: "join" }) : dropHref("/drop", drop);
  }
  return null;
}
