"use client";

import { useEffect, useRef, useState } from "react";
import { cx } from "../cx";
import { useReducedMotion } from "../hooks/use-reduced-motion";

/**
 * The pieces: where each starts across the layer (%), when it sets off (ms), its size and token colour (never the tag's
 * yellow or the Final phase's red: each has one meaning, design-spec §2). Fixed, not random, so the server-rendered
 * HTML, the first client render and every screenshot agree.
 */
const PIECES: readonly { left: number; delayMs: number; size: string; color: string }[] = [
  { left: 6, delayMs: 0, size: "h-2.5 w-1.5", color: "bg-mint" },
  { left: 14, delayMs: 220, size: "h-2 w-2", color: "bg-phase-2" },
  { left: 22, delayMs: 90, size: "h-3 w-1.5", color: "bg-phase-3" },
  { left: 31, delayMs: 300, size: "h-2 w-1.5", color: "bg-indigo-2" },
  { left: 39, delayMs: 40, size: "h-2.5 w-2", color: "bg-phase-1" },
  { left: 47, delayMs: 260, size: "h-2 w-1.5", color: "bg-mint" },
  { left: 55, delayMs: 140, size: "h-3 w-1.5", color: "bg-phase-2" },
  { left: 63, delayMs: 0, size: "h-2 w-2", color: "bg-mint" },
  { left: 71, delayMs: 200, size: "h-2.5 w-1.5", color: "bg-phase-1" },
  { left: 79, delayMs: 60, size: "h-2 w-1.5", color: "bg-indigo-2" },
  { left: 87, delayMs: 280, size: "h-3 w-1.5", color: "bg-mint" },
  { left: 94, delayMs: 120, size: "h-2 w-2", color: "bg-phase-3" },
];

/** How many pieces fall (design-spec §3 "restrained"; PRD S5 "confetti"). */
export const CONFETTI_PIECES = PIECES.length;

/**
 * D1's celebration (design-spec §3, §4): a dozen small pieces in the token colours fall once over the element it is
 * placed in (give the parent `relative`), then the layer removes itself. Decoration only: `aria-hidden`, no pointer
 * events. Nothing at all under `prefers-reduced-motion` (design-spec §3: no confetti), also when that is switched on
 * while it falls.
 */
export function Confetti() {
  const reduced = useReducedMotion();
  const [done, setDone] = useState(false);
  const layer = useRef<HTMLDivElement>(null);
  const shown = !reduced && !done;
  useEffect(() => {
    const element = layer.current;
    if (!shown || !element) return;
    // Animation events bubble: the layer goes once every piece has landed. A native listener, not `onAnimationEnd`:
    // React picks a vendor-prefixed name where `AnimationEvent` is missing (jsdom), and the end would never be heard.
    let fallen = 0;
    const onEnd = () => {
      fallen += 1;
      if (fallen >= PIECES.length) setDone(true);
    };
    element.addEventListener("animationend", onEnd);
    return () => element.removeEventListener("animationend", onEnd);
  }, [shown]);
  if (!shown) return null;
  return (
    <div
      ref={layer}
      aria-hidden="true"
      data-confetti
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {PIECES.map((piece) => (
        <span
          key={piece.left}
          className={cx(
            "absolute top-0 block opacity-0 motion-safe:animate-confetti",
            piece.size,
            piece.color,
          )}
          style={{ left: `${piece.left}%`, animationDelay: `${piece.delayMs}ms` }}
        />
      ))}
    </div>
  );
}
