"use client";

import { useT } from "@drop/i18n";
import { Banner } from "@drop/ui/kit";

// The waiting room's offline sign (F66a: the QA saw none after 4 s offline): Home's pattern — the offline banner over
// the room, and the countdown dimmed while the phone has no network (the clock keeps the server's time; nothing claims
// the drop started: F43b scenario 9).

/** The offline banner, only while offline. */
export function WaitOffline({ online }: { online: boolean }) {
  const states = useT("states");
  return online ? null : <Banner tone="offline" text={states("offTitle")} />;
}
