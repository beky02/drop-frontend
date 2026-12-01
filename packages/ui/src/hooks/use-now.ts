"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * The one shared ticker (design-spec §3, frontend-patterns "Live room"): a clock reads `useNow(250)` (a second
 * never lags or skips), an age that changes once a second ("6 s ago") `useNow(1000)` — and all subscribers of an
 * interval share a single `setInterval`, started by the first and stopped by the last, so one tick re-renders only
 * the components that read it. While the page is
 * hidden (the telebirr app in the background) the intervals stop; when it is visible again every ticker catches
 * up at once.
 *
 * Returns the **client's** `Date.now()`, never older than one interval. A countdown turns it into server time
 * with core-ts (`remainingMs({ deadlineMs, clientNowMs, serverOffsetMs })`); never subtract it from a deadline
 * directly. `null` in the exported HTML and the hydration render (the server snapshot): there is no time to count
 * from yet, so a clock shows a placeholder — never a countdown from 0, which reads `489900:00:00`.
 */
export function useNow(intervalMs = 250): number | null {
  if (!Number.isSafeInteger(intervalMs) || intervalMs <= 0) {
    throw new RangeError(
      `useNow: intervalMs must be a positive whole number of ms, got ${intervalMs}`,
    );
  }
  const subscribe = useCallback(
    (listener: () => void) => watch(intervalMs, listener),
    [intervalMs],
  );
  const snapshot = useCallback(() => ticker(intervalMs).now, [intervalMs]);
  return useSyncExternalStore(subscribe, snapshot, serverSnapshot);
}

/**
 * A value worked out from the same shared ticker's time, re-rendering only when it changes: "has this deadline passed"
 * re-renders once, at the flip, never every tick, and it is right in the very render that brings new inputs (`select`
 * is read with this render's props), never one render behind (F55, F12g L1). `select(null)` in the exported HTML. The
 * value is compared with Object.is, so it must be a primitive (an object would re-render forever).
 */
export function useNowSelect<T extends boolean | number | string | null>(
  intervalMs: number,
  select: (now: number | null) => T,
): T {
  if (!Number.isSafeInteger(intervalMs) || intervalMs <= 0) {
    throw new RangeError(
      `useNowSelect: intervalMs must be a positive whole number of ms, got ${intervalMs}`,
    );
  }
  const subscribe = useCallback(
    (listener: () => void) => watch(intervalMs, listener),
    [intervalMs],
  );
  return useSyncExternalStore(
    subscribe,
    () => select(ticker(intervalMs).now),
    () => select(null),
  );
}

type Ticker = { now: number; listeners: Set<() => void>; id?: ReturnType<typeof setInterval> };
const tickers = new Map<number, Ticker>();

/**
 * The ticker for an interval, made on first read. One nobody subscribes to (yet, or any more — a render that was
 * thrown away leaves one) refreshes its time once it is an interval old, so a first paint is never stale.
 */
function ticker(intervalMs: number): Ticker {
  let found = tickers.get(intervalMs);
  if (!found) {
    found = { now: Date.now(), listeners: new Set() };
    tickers.set(intervalMs, found);
  } else if (found.id === undefined && Date.now() - found.now >= intervalMs) {
    found.now = Date.now();
  }
  return found;
}

const hidden = () => typeof document !== "undefined" && document.visibilityState === "hidden";

function tick(t: Ticker) {
  t.now = Date.now();
  for (const notify of t.listeners) notify();
}

function start(t: Ticker, intervalMs: number) {
  if (t.id !== undefined || hidden()) return;
  t.id = setInterval(() => tick(t), intervalMs);
}

function stop(t: Ticker) {
  clearInterval(t.id);
  t.id = undefined;
}

function watch(intervalMs: number, listener: () => void): () => void {
  if (!watching()) document.addEventListener("visibilitychange", onVisibility);
  const t = ticker(intervalMs);
  t.listeners.add(listener);
  start(t, intervalMs);
  return () => {
    t.listeners.delete(listener);
    if (t.listeners.size > 0) return;
    stop(t);
    tickers.delete(intervalMs);
    if (!watching()) document.removeEventListener("visibilitychange", onVisibility);
  };
}

/** Is any ticker subscribed to? (The visibility listener lives exactly as long.) */
function watching() {
  for (const t of tickers.values()) if (t.listeners.size > 0) return true;
  return false;
}

function onVisibility() {
  for (const [intervalMs, t] of tickers) {
    if (t.listeners.size === 0) continue;
    if (hidden()) {
      stop(t);
    } else {
      tick(t); // catch up now, not at the next interval
      start(t, intervalMs);
    }
  }
}

/** What a clock shows while `useNow` is `null` (the exported HTML): a shape, never digits. */
export const NO_TIME = "\u2013:\u2013\u2013";

/** No running time in the exported HTML. */
const serverSnapshot = () => null;
