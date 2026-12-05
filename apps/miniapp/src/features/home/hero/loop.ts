"use client";

// The hero's small loops (docs/drop-handoff-v3/FRONTEND.md §3.3; F78 plan D17): the live dots' blink, the 0:03 chip's
// pulse, the poster phone's float and the kit picture's bob (F83), on transform and opacity only, with the Web Animations API: an inline <style> is
// blocked by the CSP (`style-src 'self'`), and keyframes in the shared stylesheet would load on every route. None with
// reduced motion.
import { useEffect, useRef } from "react";

const FOREVER = { iterations: Infinity, easing: "ease-in-out" } as const;

const LOOPS = {
  /** Opacity 1 → 0.25 → 1, 1.2 s. */
  blink: {
    frames: [{ opacity: 1 }, { opacity: 0.25 }, { opacity: 1 }],
    options: { ...FOREVER, duration: 1200 },
  },
  /** Scale 1 → 1.08 → 1, 1 s. */
  pulse: {
    frames: [{ transform: "scale(1)" }, { transform: "scale(1.08)" }, { transform: "scale(1)" }],
    options: { ...FOREVER, duration: 1000 },
  },
  /** Up 6 px and −8° → −6°, 3.2 s. */
  float: {
    frames: [
      { transform: "translateY(0) rotate(-8deg)" },
      { transform: "translateY(-6px) rotate(-6deg)" },
      { transform: "translateY(0) rotate(-8deg)" },
    ],
    options: { ...FOREVER, duration: 3200 },
  },
  /** The kit picture: up 6 px, 3.6 s (F83). */
  bob: {
    frames: [
      { transform: "translateY(0)" },
      { transform: "translateY(-6px)" },
      { transform: "translateY(0)" },
    ],
    options: { ...FOREVER, duration: 3600 },
  },
} satisfies Record<string, { frames: Keyframe[]; options: KeyframeAnimationOptions }>;

export type LoopName = keyof typeof LOOPS;

/** A ref for the element that runs `name` while `on` (motion allowed); cancelled when it stops or unmounts. */
export function useLoop<T extends Element>(name: LoopName, on: boolean) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const element = ref.current;
    if (!on || element === null || typeof element.animate !== "function") return;
    const { frames, options } = LOOPS[name];
    const animation = element.animate(frames, options);
    return () => animation.cancel();
  }, [name, on]);
  return ref;
}
