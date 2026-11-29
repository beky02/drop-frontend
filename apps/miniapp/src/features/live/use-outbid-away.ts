"use client";

// "You were outbid while away" (06-acceptance §9; the owner, 29 Nov 2026; F36): when the page comes back from the
// background, the room asks the server again (`resync`, or the new socket's own `sub` after a long hide) and says so
// once — only if the user was leading when the page hid and the server's answer now says they aren't. The answer is
// the server's next `you` (the `sub`'s: a resubscribe clears the one held), never a bid folded in while it is awaited
// and never the tone's kind (out of bids or short of the next fee, an outbid user's tone isn't "outbid").
import type { LiveDrop } from "@drop/live";
import { useT } from "@drop/i18n";
import { useEffect, useRef } from "react";
import { useToasts } from "../../state/toasts";
import type { RoomTone } from "./room-state";

/** A drop still running: a paused one resumes, so an outbid before the pause is still news. */
const running = (status: string | undefined) => status === "LIVE" || status === "PAUSED";

export function useOutbidWhileAway(tone: RoomTone | null, live: LiveDrop, resync: () => void) {
  const t = useT("live");
  const push = useToasts((state) => state.push);
  // The committed screen's answer and the `you` it was drawn from, for the visibility handler.
  const leading = useRef(false);
  const you = useRef(live.you);
  useEffect(() => {
    leading.current = tone?.kind === "leading";
    you.current = live.you;
  });
  const hidLeading = useRef(false);
  /** The `you` the page came back to: the decision is the server's next one. */
  const awaiting = useRef<{ you: LiveDrop["you"] } | null>(null);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        hidLeading.current = leading.current;
        awaiting.current = null;
        return;
      }
      if (!hidLeading.current) return;
      hidLeading.current = false;
      awaiting.current = { you: you.current };
      resync();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [resync]);

  const status = live.snapshot?.status;
  useEffect(() => {
    const back = awaiting.current;
    if (back === null || live.you === null || live.you === back.you) return;
    awaiting.current = null;
    // Still the leader, or the drop is over (the room leaves for the result): nothing to say.
    if (live.you.isLeader || !running(status)) return;
    push({ title: t("outbidAway"), tone: "info" });
  }, [live.you, status, push, t]);
}
