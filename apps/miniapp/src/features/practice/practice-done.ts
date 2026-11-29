"use client";

// Whether a practice round was finished on this phone (the owner, 29 Nov 2026; F36): practice is client-only, so `/me`
// never knows; Home's Get started reads this to tick its practice step. A per-phone convenience, nothing personal,
// saved through the stores' wrapper (`state/storage.ts`, ADR-F11): blocked storage reads as "not yet" and nothing breaks.
import { useSyncExternalStore } from "react";
import { readJson, writeJson, type StoreKey } from "../../state/storage";

export const PRACTICE_DONE_KEY: StoreKey = "drop.practiceDone.v1";
const listeners = new Set<() => void>();

const read = () =>
  readJson(PRACTICE_DONE_KEY, (value) => (typeof value === "boolean" ? value : null), false);

/** The practice result calls it once a round has ended (won or not). */
export function markPracticeDone() {
  writeJson(PRACTICE_DONE_KEY, true);
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Another tab of the same WebView finishing a round.
  const onStorage = (event: StorageEvent) => {
    if (event.key === PRACTICE_DONE_KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** True once a round was finished on this phone; false in the exported HTML (no storage there). */
export function usePracticeDone(): boolean {
  return useSyncExternalStore(subscribe, read, () => false);
}
