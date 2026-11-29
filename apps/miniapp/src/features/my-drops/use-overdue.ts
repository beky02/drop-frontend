"use client";

// Whether a row's drop has run out of time with its result not in yet (0.13.24: a LIVE drop past its `deadlineAt`
// stays in Active; show "result coming", never Bid back — its next fee is still set but no bid is taken). F30d.
import { queryKeys, type Schemas } from "@drop/api";
import { serverNowMs } from "@drop/core-ts";
import type { LiveDrop } from "@drop/live";
import { useNow } from "@drop/ui";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useServerOffset } from "../drops/live-slots";

type Row = Schemas["MyDropRow"];

/** When the list was read: the server's clock then (`X-Server-Time`), and the phone's (the query's `dataUpdatedAt`). */
export interface ReadAt {
  serverMs: number | null;
  clientMs: number;
}

/**
 * - **Followed, with a live clock** (the socket speaking): the drop's own clock decides (resets move the deadline, F37; a resumed drop runs
 *   and a paused one stands still, whatever status the row was read with).
 * - **Otherwise** (not followed, or its socket still connecting or silent): the row as the server answered it — overdue
 *   only if it was LIVE and its deadline had passed by the server's clock at that read (a passed deadline can't move:
 *   later bids are refused). Never the phone's clock, and never a deadline read earlier against "now" (bids move it).
 * - **If the deadline may have passed since** (the server's time from the cards' pong offset, else from that read):
 *   the list is read again once, and the server's answer decides.
 * On the one shared ticker the card's clock uses.
 */
export function useOverdue(
  row: Row,
  live: LiveDrop,
  followed: boolean,
  readAt: ReadAt | null,
): boolean {
  const now = useNow();
  const pongOffset = useServerOffset();
  const client = useQueryClient();
  // The socket's clock only while it speaks: a silent one's held deadline isn't the drop's (F12c L1).
  const left =
    followed && now !== null && live.connection === "live" ? live.remainingMs(now) : null;
  // A deadline a live socket saw pass can't move (later bids are refused): kept through a silence after it, never a
  // priced Bid back again (F12d's live-clock review L1). Keyed by that deadline, so a fresh snapshot's new one decides.
  const held = live.snapshot?.deadlineAt ?? null;
  const passedLive = left !== null && left <= 0 ? held : null;
  const [seenPassed, setSeenPassed] = useState<string | null>(null);
  // State adjusted while rendering (React's pattern for state that follows a value): no effect, no extra pass.
  if (passedLive !== null && passedLive !== seenPassed) setSeenPassed(passedLive);
  const deadline =
    row.status === "LIVE" && row.deadlineAt !== null ? Date.parse(row.deadlineAt) : null;
  const atRead =
    deadline !== null && readAt !== null && readAt.serverMs !== null && deadline <= readAt.serverMs;
  const offset =
    live.serverOffsetMs ??
    pongOffset ??
    (readAt !== null && readAt.serverMs !== null ? readAt.serverMs - readAt.clientMs : null);
  const passedSince =
    left === null &&
    !atRead &&
    deadline !== null &&
    now !== null &&
    offset !== null &&
    serverNowMs({ clientNowMs: now, serverOffsetMs: Math.round(offset) }) >= deadline;
  useEffect(() => {
    if (passedSince) void client.invalidateQueries({ queryKey: queryKeys.myDrops("active") });
  }, [passedSince, client]);
  if (left !== null) return left <= 0;
  if (followed && held !== null && seenPassed === held) return true;
  return atRead;
}
