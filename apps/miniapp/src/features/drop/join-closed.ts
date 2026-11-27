// What a `JOIN_CLOSED` answer leaves on Detail (F27b, review S1/D3/L5/M4). The server's 409 is more specific than the
// drop it read: the bar stays closed while the drop reads as it did when the answer came. It lapses when the drop
// changes (it starts, pauses, ends: the bar follows the drop) or, for an answer that came before the opening, once the
// server's now passes it. `states.closedBody` ("ended before you joined, so nothing was charged") shows only when
// nothing may have charged and the first read after the answer says the drop had ended (the owner, 27 Nov 2026).
import type { Schemas } from "@drop/api";

type Status = Schemas["DropStatus"];

const ENDED: ReadonlySet<Status> = new Set([
  "CLOSED",
  "AWARDED",
  "NO_WINNER",
  "FULFILLED",
  "FORFEITED",
  "CANCELLED",
  "POSTPONED",
]);

export interface ClosedAnswer {
  /** The server's now when the answer came. */
  atMs: number;
  /** The drop's status as the page read it when the answer came. */
  status: Status;
  /** When the drop shown then was read (`dataUpdatedAt`). */
  readAt: number;
  /** `joinRefusal(…).nothingCharged`: no send of this tap may have charged. */
  nothingCharged: boolean;
  /** The status of the first read after the answer; null until it lands. */
  reread: Status | null;
}

export const closedAnswer = (answer: Omit<ClosedAnswer, "reread">): ClosedAnswer => ({
  ...answer,
  reread: null,
});

/** Records the first read after the answer (the join's own refetch, F27a). */
export const withRead = (
  closed: ClosedAnswer,
  drop: { status: Status; readAt: number },
): ClosedAnswer =>
  closed.reread === null && drop.readAt > closed.readAt
    ? { ...closed, reread: drop.status }
    : closed;

/** Whether the bar is still closed by the answer. */
export function joinClosedHolds(
  closed: ClosedAnswer | null,
  {
    status,
    opensAtMs,
    serverNowMs,
  }: { status: Status; opensAtMs: number; serverNowMs: number | null },
): boolean {
  if (closed === null || closed.status !== status) return false;
  return !(closed.atMs < opensAtMs && serverNowMs !== null && serverNowMs >= opensAtMs);
}

/** Whether the ended bar may say nothing was charged. */
export const saysNothingCharged = (closed: ClosedAnswer | null): boolean =>
  closed !== null && closed.nothingCharged && closed.reread !== null && ENDED.has(closed.reread);
