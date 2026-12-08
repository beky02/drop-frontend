"use client";

// A running drop's lobby or room clock outside the live room (design-spec §2.5, §2.7; F43b, TDD §9): it ticks only while
// the socket speaks; cut off or silent, it holds the value and the phase it showed, `stale`, until the server's fresh
// answer. One rule for the phone's when card and the desktop page's when box and photo chip (F95 review L2, L3).
import type { LiveDrop } from "@drop/live";
import { useNow } from "@drop/ui";
import { useState } from "react";
import { cardPhase, type CardPhase } from "../drops/live-clock";

export interface HeldClock {
  /** What is left on the server's clock, or the held value; null before there is anything to count. */
  ms: number | null;
  /** Held or not speaking: drawn dimmed, never as a live clock. */
  stale: boolean;
  phase: CardPhase | null;
}

export function useHeldClock(live: LiveDrop): HeldClock {
  const clientNowMs = useNow();
  const phase = cardPhase(live);
  const speaking = live.connection === "live";
  const [wasSpeaking, setWasSpeaking] = useState(speaking);
  const [held, setHeld] = useState<{ ms: number; phase: CardPhase | null } | null>(null);
  // State adjusted while rendering, set only when the connection changes, from the server's last state.
  if (speaking !== wasSpeaking) {
    setWasSpeaking(speaking);
    const ms = speaking || clientNowMs === null ? null : live.remainingMs(clientNowMs);
    setHeld(ms === null ? null : { ms, phase });
  }
  const ms = speaking
    ? clientNowMs === null
      ? null
      : live.remainingMs(clientNowMs)
    : (held?.ms ?? null);
  return {
    ms,
    stale: held !== null || live.connection === "stale" || live.connection === "offline",
    phase: held === null ? phase : held.phase,
  };
}
