"use client";

// "You were outbid while away" (06-acceptance §9; the owner, 29 Nov 2026; F36): when the page comes back from the
// background, the room asks the server again (`resync`) and, once that fresh snapshot is in on a live connection, says
// so once — only if the user was leading when the page hid and the server's state now says outbid. Never a guess: while
// the two answers don't agree yet (syncing) it waits; leading again, or the drop over, says nothing.
import type { LiveDrop } from "@drop/live";
import { useT } from "@drop/i18n";
import { useEffect, useRef } from "react";
import { useToasts } from "../../state/toasts";
import type { RoomTone } from "./room-state";

export function useOutbidWhileAway(tone: RoomTone | null, live: LiveDrop, resync: () => void) {
  const t = useT("live");
  const push = useToasts((state) => state.push);
  // The committed screen's answer and snapshot, for the visibility handler.
  const leading = useRef(false);
  const shown = useRef(live.snapshot);
  useEffect(() => {
    leading.current = tone?.kind === "leading";
    shown.current = live.snapshot;
  });
  const hidLeading = useRef(false);
  /** The snapshot the page came back to: the answer is decided on a newer one (the resync's). */
  const awaiting = useRef<{ snapshot: LiveDrop["snapshot"] } | null>(null);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        hidLeading.current = leading.current;
        return;
      }
      if (!hidLeading.current) return;
      hidLeading.current = false;
      awaiting.current = { snapshot: shown.current };
      resync();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [resync]);

  // Runs on each new snapshot or answer; the resync's snapshot is the first that can decide.
  useEffect(() => {
    const back = awaiting.current;
    if (back === null || live.snapshot === back.snapshot || live.connection !== "live") return;
    if (tone?.kind === "outbid") {
      push({ title: t("outbidAway"), tone: "info" });
      awaiting.current = null;
      return;
    }
    // The two answers don't agree yet on a running drop: wait for them.
    if (tone === null && live.snapshot?.status === "LIVE") return;
    // Leading again, or the drop isn't running any more: nothing to say.
    awaiting.current = null;
  }, [live.snapshot, live.connection, tone, push, t]);
}
