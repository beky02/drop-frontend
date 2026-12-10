"use client";

// The quiz's pick (F35; F110), held above the phone and desktop layouts so a resize across 1024 px keeps it. A wrong
// pick shakes the choices, only without reduced motion (design-spec §3), where the WebView can animate. The choices'
// group is the caller's ref, handed to the layout on screen on its own (not in the pick: React Compiler would take the
// whole object for a ref then, F109).
import { useReducedMotion } from "@drop/ui";
import { useState, type RefObject } from "react";
import { PEOPLE, WINNER } from "./lesson-data";

export interface QuizPick {
  picked: (typeof PEOPLE)[number] | null;
  /** The pick is the winner. */
  right: boolean;
  choose: (name: (typeof PEOPLE)[number]) => void;
}

const SHAKE: Keyframe[] = [
  { transform: "translateX(0)" },
  { transform: "translateX(-6px)" },
  { transform: "translateX(6px)" },
  { transform: "translateX(0)" },
];

/** `group`: the choices' group, which a wrong pick shakes (the layout on screen holds it). */
export function usePick(group: RefObject<HTMLDivElement | null>): QuizPick {
  const reduced = useReducedMotion();
  const [picked, setPicked] = useState<QuizPick["picked"]>(null);
  const choose = (name: (typeof PEOPLE)[number]) => {
    setPicked(name);
    if (name !== WINNER && !reduced) {
      group.current?.animate?.(SHAKE, { duration: 300, easing: "ease-in-out" });
    }
  };
  return { picked, right: picked === WINNER, choose };
}
