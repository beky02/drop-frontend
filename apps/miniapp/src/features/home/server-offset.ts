"use client";

// The server's clock on Home (F83 plan D7, contract 0.13.41's server time rule): the pong offset a followed drop saw
// (the live slots'), else the offset from the token-less `GET /drops` and `GET /winners` answers' `X-Server-Time`,
// stamped when the API sent them (a shared answer included). Never `/config`'s (`max-age=60`: the browser reuses it
// with its old header) and never another read's. The samples are smoothed by the socket's pong rule (TDD §6.3,
// `@drop/live`'s time-sync.ts: the lowest round trip of the last 5), written here because importing that module into
// Home's first load regroups the chunks Home shares with the Detail and the room (+0.3 kB there, past the 290 kB gate).
// A guest has no socket, so the lists' offset is theirs. None yet: the phone's clock (null).
//
// Home puts the sampler on the API client itself (`useListClock`, once per client): it lives in Home's code, so no other
// route's first load carries it (the 290 kB gate); once Home has run, the Drops and Winners pages' reads feed it too.
import type { ApiClient } from "@drop/api";
import { useSyncExternalStore } from "react";
import { useServerOffset } from "../drops/live-slots";

type Middleware = Parameters<ApiClient["use"]>[0];

/** The shared reads whose answers give the server's clock (0.13.41): the drop lists and the winners. */
const SHARED_LISTS = new Set(["/drops", "/winners"]);

/** How many readings the estimate looks at (TDD §6.3, as the live socket's pongs). */
const WINDOW = 5;
/**
 * A reading older than this is dropped (review L1): list reads come minutes apart, not every 2 s like pings, so an old
 * reading would outlast a clock the phone corrected since.
 */
const MAX_AGE_MS = 2 * 60_000;

let readings: { rttMs: number; offsetMs: number; atMs: number }[] = [];
const listeners = new Set<() => void>();
let offsetMs: number | null = null;
const sentAt = new Map<string, number>();

/**
 * One answer's reading: when the request left and its answer came (this device's clock), and the server's clock then.
 * offset = server − (sent + rtt / 2) from the lowest round trip of the last 5 (a tie: the newer), whole ms.
 */
export function takeListReading(sentAtMs: number, receivedAtMs: number, serverMs: number): void {
  const rttMs = receivedAtMs - sentAtMs;
  if (rttMs < 0) return;
  readings = readings.filter((reading) => receivedAtMs - reading.atMs <= MAX_AGE_MS);
  readings.push({ rttMs, offsetMs: serverMs - (sentAtMs + rttMs / 2), atMs: receivedAtMs });
  if (readings.length > WINDOW) readings.shift();
  const best = readings.reduce((a, b) => (b.rttMs <= a.rttMs ? b : a));
  const next = Math.round(best.offsetMs);
  if (next === offsetMs) return;
  offsetMs = next;
  for (const listener of listeners) listener();
}

/**
 * Notes when a `GET /drops` or `GET /winners` leaves and, from its answer, the server's clock: only a token-less one
 * (the shared answer the rule speaks of), and only a whole-ms `X-Server-Time`.
 */
export const listClock: Middleware = {
  onRequest({ id, schemaPath, request }) {
    if (request.method === "GET" && SHARED_LISTS.has(schemaPath)) sentAt.set(id, Date.now());
    return undefined;
  },
  onResponse({ id, request, response }) {
    const sent = sentAt.get(id);
    sentAt.delete(id);
    const header = response.headers.get("X-Server-Time")?.trim() ?? "";
    const serverMs = Number(header);
    if (
      sent === undefined ||
      request.headers.has("Authorization") ||
      !/^\d{1,16}$/.test(header) ||
      !Number.isSafeInteger(serverMs)
    )
      return undefined;
    takeListReading(sent, Date.now(), serverMs);
    return undefined;
  },
  onError({ id }) {
    sentAt.delete(id);
    return undefined;
  },
};

const watched = new WeakSet<ApiClient>();

/** Puts the sampler on `api` once (idempotent: the app's client is one for the page's life, a test's one per test). */
export function watchListClock(api: ApiClient): void {
  if (watched.has(api)) return;
  watched.add(api);
  api.use(listClock);
}

/** Home's hook: the sampler on its API client before its lists are read (called first in HomeScreen's render). */
export function useListClock(api: ApiClient): void {
  watchListClock(api);
}

function subscribe(listener: () => void) {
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

/** Tests only: forget the offset. */
export function resetHomeOffset(): void {
  readings = [];
  offsetMs = null;
  sentAt.clear();
}

/** Tests only: the current offset, outside React. */
export function listOffsetNow(): number | null {
  return offsetMs;
}
