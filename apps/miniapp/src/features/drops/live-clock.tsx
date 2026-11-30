"use client";

// A live drop's clock on a card (F26a, design-spec §2.5 and §2.7): the lobby view only — the clock and the phase,
// never the room. Followed through a slot (./live-slots.tsx): while it holds one the clock ticks with the server's
// offset (`LiveDrop.remainingMs`, the one shared ticker) while its socket speaks; when it gives the slot back or the
// socket is cut off the last value stays, frozen; before any value (signed out: no ticket before B21; or before the
// first message) "–:––" without a phase.
import { formatCountdown } from "@drop/core-ts";
import { useLiveDrop, type LiveDrop } from "@drop/live";
import { NO_TIME, useNow } from "@drop/ui";
import { ClockPanel, type PhaseKind } from "@drop/ui/kit";
import { useEffect } from "react";
import { useLiveSlot, useLiveSlots } from "./live-slots";

export type CardPhase = { phaseKind: PhaseKind; resetS: number };

/**
 * The phase a card shows, keyed on its kind: the lobby's (`lobby.phase`), or for a drop the user is in the room
 * snapshot's (`phases[phaseIndex].kind`). Null while there is none, or the server sent no kind (before B26).
 */
export function cardPhase(live: LiveDrop): CardPhase | null {
  if (live.lobby !== null) {
    // 0.13.16: the lobby's phase has no kind until B26b, as the snapshot's phases.
    const { kind, resetS } = live.lobby.phase;
    return kind ? { phaseKind: kind, resetS } : null;
  }
  const snapshot = live.snapshot;
  if (snapshot === null || snapshot.phaseIndex === null || snapshot.resetS === null) return null;
  const kind = snapshot.phases[snapshot.phaseIndex]?.kind;
  return kind ? { phaseKind: kind, resetS: snapshot.resetS } : null;
}

/** A card's live drop: its slot's `ref`, and the drop's live view while the slot is granted (else none). */
export function useFollowedDrop(dropId: string) {
  const { ref, granted } = useLiveSlot(dropId);
  const live = useLiveDrop(granted ? dropId : null);
  return { ref, live, followed: granted };
}

/**
 * A followed drop's time left and phase on the one ticker. Without a live value (not followed, the socket cut off or
 * silent, or the drop ended) the last value it showed, frozen and marked `stale` (dimmed, TDD §9: never a live-looking
 * clock); nulls before any. Also keeps the server's offset for the countdowns that follow no drop (plan D9).
 */
export function useCardClock(dropId: string, live: LiveDrop, followed: boolean) {
  const slots = useLiveSlots();
  const now = useNow();
  // The socket's clock only while it speaks (F43b): a cut-off or silent one's held deadline isn't the drop's.
  const remainingMs =
    followed && now !== null && live.connection === "live" ? live.remainingMs(now) : null;
  const recalled = slots.recall(dropId);
  const current =
    remainingMs === null
      ? null
      : { remainingMs, phase: cardPhase(live) ?? recalled?.phase ?? null };
  const offsetMs = live.serverOffsetMs;
  useEffect(() => {
    if (current !== null) slots.remember(dropId, current);
    if (offsetMs !== null) slots.rememberOffset(offsetMs);
  });
  if (current !== null) return { ...current, stale: false };
  return recalled ? { ...recalled, stale: true } : { remainingMs: null, phase: null, stale: false };
}

/** The card's ClockPanel: ticking while followed, the last value when not, "–:––" before any. */
export function LiveCardClock({
  dropId,
  live,
  followed,
}: {
  dropId: string;
  live: LiveDrop;
  followed: boolean;
}) {
  const { remainingMs, phase, stale } = useCardClock(dropId, live, followed);
  return <ClockPanel size="card" remainingMs={remainingMs} stale={stale} {...(phase ?? {})} />;
}

/** The same clock as text ("0:47", "–:––" before any): Your drops' mini card. */
export function LiveClockText({
  dropId,
  live,
  followed,
}: {
  dropId: string;
  live: LiveDrop;
  followed: boolean;
}) {
  const { remainingMs, stale } = useCardClock(dropId, live, followed);
  return remainingMs === null ? (
    <span aria-hidden="true">{NO_TIME}</span>
  ) : (
    // Dimmed by the caption colour and a lighter weight, not by opacity: its small text keeps AA contrast on white and
    // paper (F43b).
    <span
      data-digits
      data-stale={stale || undefined}
      className={stale ? "font-medium text-text-3" : undefined}
    >
      {formatCountdown(remainingMs)}
    </span>
  );
}
