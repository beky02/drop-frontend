"use client";

import { useSyncExternalStore } from "react";

export const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

/**
 * `true` when the phone asks for reduced motion (design-spec §3: no pulse, no confetti, nothing slides). CSS
 * animations already sit behind `motion-safe:`; this is for logic that must branch, such as the clock's pulse.
 */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, snapshot, () => false);
}

function subscribe(listener: () => void) {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}

const snapshot = () => window.matchMedia(REDUCED_MOTION).matches;
