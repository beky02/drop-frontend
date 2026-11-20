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

/** One MediaQueryList for every subscriber and render (made on first use, in the browser). */
let query: MediaQueryList | undefined;
const media = () => (query ??= window.matchMedia(REDUCED_MOTION));

function subscribe(listener: () => void) {
  const list = media();
  list.addEventListener("change", listener);
  return () => list.removeEventListener("change", listener);
}

const snapshot = () => media().matches;
