// The server's clock from shared answers (contract 0.13.41, the server time rule; F83): a token-less `GET /drops` or
// `GET /winners` answer carries an `X-Server-Time` stamped when the API sent it, also when it replays its own copy, so a
// guest's "starts in" countdown may take its offset from them. Never from `GET /config` (`max-age=60`: the browser
// reuses it with its old header), and never from an answer the browser kept: only these two reads take the middleware.
// The answers themselves keep no clock (F64); the samples go here, and the app smooths them as the live socket's pongs
// (`@drop/live`'s time sync: the lowest round trip of the last few).
import type { Middleware } from "openapi-fetch";

/** One answer's clock reading: when the request left and the answer came (this device's clock), and the server's. */
export interface ServerTimeSample {
  sentAtMs: number;
  receivedAtMs: number;
  /** `X-Server-Time`: the server's clock in epoch ms (the contract). */
  serverMs: number;
}

/** Samples kept for a listener that subscribes late (the time sync's own window). */
const KEPT = 5;

const samples: ServerTimeSample[] = [];
const listeners = new Set<(sample: ServerTimeSample) => void>();
const sentAt = new Map<string, number>();

/**
 * Put on a shared public read (`dropsQuery`, `winnersQuery`) after `asSpectator`: notes when the request leaves and,
 * from its answer, the server's clock. An answer without a whole-ms header gives nothing.
 */
export const sharedServerTime: Middleware = {
  onRequest({ id }) {
    sentAt.set(id, Date.now());
    return undefined;
  },
  onResponse({ id, response }) {
    const sent = sentAt.get(id);
    sentAt.delete(id);
    const header = response.headers.get("X-Server-Time")?.trim() ?? "";
    if (sent === undefined || !/^\d{1,16}$/.test(header)) return undefined;
    const sample = { sentAtMs: sent, receivedAtMs: Date.now(), serverMs: Number(header) };
    samples.push(sample);
    if (samples.length > KEPT) samples.shift();
    for (const listener of listeners) listener(sample);
    return undefined;
  },
  onError({ id }) {
    sentAt.delete(id);
    return undefined;
  },
};

/**
 * Every sample from now on, after the ones already kept (oldest first). Returns the unsubscribe.
 */
export function onSharedServerTime(listener: (sample: ServerTimeSample) => void): () => void {
  for (const sample of samples) listener(sample);
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Tests only: forget every sample and listener. */
export function resetSharedServerTime(): void {
  samples.length = 0;
  listeners.clear();
  sentAt.clear();
}
