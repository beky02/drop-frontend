"use client";

// When a page that follows a drop reads REST for the user's state in it (F57c D4; F75 D4: the waiting room's rule, now
// the live room's too): only when the socket's `you` doesn't come. At 10,000 players, every read at a shared moment
// (the start, an event) is made by every player in the same second; the `you` carries the server's numbers instead.
import type { LiveDrop } from "@drop/live";
import { useEffect, useState } from "react";
import { YOU_WAIT_MS } from "../../lib/live";

/**
 * How long a page waits for the socket to answer its `sub` before reading REST anyway (F57c D4): an unregistered user's
 * scheduled drop gets no snapshot, and a socket that can't connect says nothing. Well under the live client's 5 s wait
 * for a snapshot, so REST's word (lifecycle-only) can land before it replaces the socket on 3G (review L2).
 */
export const ANSWER_WAIT_MS = 2_000;

/**
 * Whether REST is due for the user's state: `YOU_WAIT_MS` after a snapshot that answered this page's `sub` with no `you`
 * (a resubscribe clears the `you` but keeps the snapshot it had: only a newer one answers it, review L1); at once on the
 * lobby or a non-player's snapshot (no `you` follows them, the contract), an offline socket or a stop; after
 * `ANSWER_WAIT_MS` with no answer at all. Latched once due (`setDue`, the page's state, so the page can also make it
 * due itself: the room after a refused bid, F75 D4).
 */
export function useRestDue(
  live: LiveDrop,
  signedIn: boolean,
  [due, setDue]: [boolean, (due: boolean) => void],
) {
  // The snapshot held when the `you` went: not an answer to the `sub` that cleared it.
  const [lastYou, setLastYou] = useState(live.you);
  const [held, setHeld] = useState<LiveDrop["snapshot"]>(null);
  if (live.you !== lastYou) {
    setLastYou(live.you);
    if (live.you === null) setHeld(live.snapshot);
  }
  const youCame = live.you !== null;
  const answered = live.snapshot !== null && live.snapshot !== held;
  const atOnce =
    !youCame &&
    (live.mode === "lobby" ||
      (answered && live.snapshot?.isRegistered === false) ||
      live.connection === "offline" ||
      live.stopped !== null);
  // Adjusted as the page renders, never from an effect: the reads go out on this render.
  if (signedIn && atOnce && !due) setDue(true);
  useEffect(() => {
    if (!signedIn || due || youCame) return;
    const timer = setTimeout(() => setDue(true), answered ? YOU_WAIT_MS : ANSWER_WAIT_MS);
    return () => clearTimeout(timer);
  }, [signedIn, due, youCame, answered, setDue]);
}
