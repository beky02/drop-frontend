"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * The one shared ticker (design-spec §3, frontend-patterns "Live room"): every component that shows a running
 * time reads `useNow(250)`, and all of them share a single `setInterval` per interval — started by the first
 * subscriber, stopped by the last — so one tick re-renders only the components that read it.
 *
 * Returns the **client's** `Date.now()`. A countdown turns it into server time with core-ts
 * (`remainingMs({ deadlineMs, clientNowMs, serverOffsetMs })`); never subtract it from a deadline directly.
 * Clocks render only with client data, after hydration (the static HTML has no deadline to count down).
 */
export function useNow(intervalMs = 250): number {
  const subscribe = useCallback(
    (listener: () => void) => watch(intervalMs, listener),
    [intervalMs],
  );
  const snapshot = useCallback(() => ticker(intervalMs).now, [intervalMs]);
  return useSyncExternalStore(subscribe, snapshot, serverSnapshot);
}

type Ticker = { now: number; listeners: Set<() => void>; id?: ReturnType<typeof setInterval> };
const tickers = new Map<number, Ticker>();

function ticker(intervalMs: number): Ticker {
  let found = tickers.get(intervalMs);
  if (!found) {
    found = { now: Date.now(), listeners: new Set() };
    tickers.set(intervalMs, found);
  }
  return found;
}

function watch(intervalMs: number, listener: () => void): () => void {
  const t = ticker(intervalMs);
  t.listeners.add(listener);
  if (t.id === undefined) {
    t.now = Date.now();
    t.id = setInterval(() => {
      t.now = Date.now();
      for (const notify of t.listeners) notify();
    }, intervalMs);
  }
  return () => {
    t.listeners.delete(listener);
    if (t.listeners.size === 0) {
      clearInterval(t.id);
      tickers.delete(intervalMs);
    }
  };
}

/** No running time in the exported HTML. */
const serverSnapshot = () => 0;
