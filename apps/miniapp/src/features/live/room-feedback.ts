"use client";

// The room's feedback (F28 AC8, F28b plan D1–D3): a vibration and a short tone when the user is outbid and when the
// drop enters its Final or Last call phase (03-flows §6), only while the device prefs' sound is on. Both follow the
// server's state only: "outbid" needs both answers to have said the user led, then another leader; "entering" needs a
// known phase before, so opening the room already in Final, or a resubscribe that loses the kind for a moment, says
// nothing. No timers of its own.
import { haptic } from "@drop/ui";
import { isFinalPhase, type PhaseKind } from "@drop/ui/kit";
import { useEffect, useRef } from "react";
import { playTone } from "./room-sound";

export interface RoomFeedbackInput {
  /** The phase's kind (the snapshot's, else REST's); null when neither says (B26 not served). */
  phaseKind: PhaseKind | null;
  /** The phase's index (the live view's, else the snapshot's); null when unknown. */
  phaseIndex: number | null;
  /** Both server answers say the user leads (room-state `isLeading`). */
  leading: boolean;
  /** The snapshot's leader is someone else (both handles known). */
  otherLeads: boolean;
  /** The device prefs' `sound` (Me's "Sound effects"). */
  sound: boolean;
  /** Whose room it is (`Me.handle`): a hand-over to another user starts the memory again. */
  who: string | null;
}

export function useRoomFeedback({
  phaseKind,
  phaseIndex,
  leading,
  otherLeads,
  sound,
  who,
}: RoomFeedbackInput) {
  /**
   * The furthest phase the room has seen: phases only go forward, so an older snapshot for a moment (FINAL → HOT →
   * FINAL, review L1) or an unknown one in between (a resubscribe) isn't entering it again.
   */
  const furthest = useRef<number | null>(null);
  /** The user led, as far as the room knows: kept while the two answers disagree (neither the user nor another). */
  const led = useRef(leading);
  const owner = useRef(who);

  useEffect(() => {
    if (phaseKind === null || phaseIndex === null) return;
    const before = furthest.current;
    if (before !== null && phaseIndex <= before) return;
    furthest.current = phaseIndex;
    // The first phase the room knows is where it opened: nothing entered.
    if (before === null || !isFinalPhase(phaseKind)) return;
    if (sound) {
      haptic("phase");
      playTone("phase");
    }
  }, [phaseKind, phaseIndex, sound]);

  useEffect(() => {
    if (owner.current !== who) {
      // Another user's room now: what the last one led says nothing about this one.
      owner.current = who;
      led.current = leading;
      return;
    }
    if (leading) {
      led.current = true;
      return;
    }
    if (!otherLeads) return; // the two answers don't agree yet (F28a L1): nothing known
    const wasLeading = led.current;
    led.current = false;
    if (wasLeading && sound) {
      haptic("outbid");
      playTone("outbid");
    }
  }, [leading, otherLeads, sound, who]);
}
