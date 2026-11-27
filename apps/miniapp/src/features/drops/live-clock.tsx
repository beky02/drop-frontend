"use client";

// A live drop's clock on a card (F26a, design-spec §2.5 and §2.7): the lobby view only — the clock and the phase,
// never the room. Followed through a slot (./live-slots.tsx): while it holds one the clock ticks with the server's
// offset (`LiveDrop.remainingMs`, the one shared ticker); when it gives it back the last value stays, frozen; before
// any value (signed out: no ticket before B21; or before the first message) "–:––" without a phase.
import { useLiveDrop, type LiveDrop } from "@drop/live";
import { useNow } from "@drop/ui";
import { ClockPanel, type PhaseKind } from "@drop/ui/kit";
import { useRef } from "react";
import { useLiveSlot } from "./live-slots";

export type CardPhase = { phaseKind: PhaseKind; resetS: number };

/**
 * The phase a card shows, keyed on its kind: the lobby's (`lobby.phase`), or for a drop the user is in the room
 * snapshot's (`phases[phaseIndex].kind`). Null while there is none, or the server sent no kind (before B26).
 */
export function cardPhase(live: LiveDrop): CardPhase | null {
  if (live.lobby !== null) {
    return { phaseKind: live.lobby.phase.kind, resetS: live.lobby.phase.resetS };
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

/** The card's ClockPanel: ticking while followed, the last value when not, "–:––" before any. */
export function LiveCardClock({ live, followed }: { live: LiveDrop; followed: boolean }) {
  const now = useNow();
  const last = useRef<{ remainingMs: number | null; phase: CardPhase | null }>({
    remainingMs: null,
    phase: null,
  });
  if (followed && now !== null) {
    const remainingMs = live.remainingMs(now);
    if (remainingMs !== null) {
      last.current = { remainingMs, phase: cardPhase(live) ?? last.current.phase };
    }
  }
  const { remainingMs, phase } = last.current;
  return <ClockPanel size="card" remainingMs={remainingMs} {...(phase ?? {})} />;
}
