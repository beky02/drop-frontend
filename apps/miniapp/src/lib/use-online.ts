"use client";

import { useSyncExternalStore } from "react";

const subscribeOnline = (listener: () => void) => {
  window.addEventListener("online", listener);
  window.addEventListener("offline", listener);
  return () => {
    window.removeEventListener("online", listener);
    window.removeEventListener("offline", listener);
  };
};

/**
 * The phone's network state (`navigator.onLine`), online in the exported HTML. One hook for every screen with an
 * offline sign (Home, Drops, the waiting room; F70, F66a review Q3).
 */
export function useOnline(): boolean {
  return useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );
}
