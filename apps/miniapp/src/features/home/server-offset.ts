"use client";

// The server's clock on Home (F83, contract 0.13.41): the pong offset a followed drop saw (the live slots'), else the
// offset from the token-less `/drops` and `/winners` answers' `X-Server-Time` (`@drop/api`'s samples), smoothed as the
// socket's pongs are (`@drop/live`'s time sync: the lowest round trip of the last 5). A guest has no socket, so the
// lists' offset is theirs; never `/config`'s (it never feeds the samples). None yet: the phone's clock (null).
import { onSharedServerTime } from "@drop/api";
import { createTimeSync } from "@drop/live";
import { useSyncExternalStore } from "react";
import { useServerOffset } from "../drops/live-slots";

let sync = createTimeSync();
const listeners = new Set<() => void>();
let offsetMs: number | null = null;
let started = false;
let stop: (() => void) | null = null;

/** Starts listening on first use; the samples kept before it count too. */
function start() {
  if (started) return;
  started = true;
  stop = onSharedServerTime(({ sentAtMs, receivedAtMs, serverMs }) => {
    const t0 = sync.ping(sentAtMs);
    if (!sync.pong({ t0, serverTime: new Date(serverMs).toISOString() }, receivedAtMs)) return;
    if (sync.offsetMs === offsetMs) return;
    offsetMs = sync.offsetMs;
    for (const listener of listeners) listener();
  });
}

function subscribe(listener: () => void) {
  start();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The shared answers' offset alone (server − this device, whole ms), null before one. */
export function useListOffset(): number | null {
  return useSyncExternalStore(
    subscribe,
    () => offsetMs,
    () => null,
  );
}

/** Home's offset: the socket's when a followed drop gave one, else the shared answers', else null (the phone's). */
export function useHomeOffset(): number | null {
  const socket = useServerOffset();
  const lists = useListOffset();
  return socket ?? lists;
}

/** Tests only: forget the offset and listen again on next use. */
export function resetHomeOffset(): void {
  stop?.();
  stop = null;
  started = false;
  sync = createTimeSync();
  offsetMs = null;
}
