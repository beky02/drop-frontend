// The mini-app's one API client (ADR-F02). In mock mode every request waits for F01c's MSW mocks to start in the
// browser (F01d); in live mode it talks to drop-backend. `getToken` is F02's (session).
import { MOCK_BASE_URL, createApiClient, type ApiClient } from "@drop/api";

export type ApiMode = "mock" | "live";

/** Inlined at build time by next.config.ts ("mock" or "live"): a live build drops every mock branch below. */
export const API_MODE: ApiMode = process.env.NEXT_PUBLIC_API_MODE === "mock" ? "mock" : "live";

/** drop-backend in live mode; the contract's local server unless configured (F12 pins production). */
const LIVE_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000/v1";

export interface AppApi {
  api: ApiClient;
  /** Resolves once requests can be answered: the mock worker started (mock), at once (live). */
  ready(): Promise<void>;
}

/**
 * The client and its ready gate. In mock mode pass `startMocks`: every request waits for it (started once; a failed
 * start is tried again by the next request). Without it (live) requests go straight out.
 */
export function createAppApi({
  baseUrl,
  startMocks,
}: {
  baseUrl: string;
  startMocks?: () => Promise<void>;
}): AppApi {
  let starting: Promise<void> | undefined;
  const ready = (): Promise<void> => {
    if (!startMocks) return Promise.resolve();
    starting ??= startMocks().catch((error: unknown) => {
      starting = undefined;
      throw error;
    });
    return starting;
  };
  const api = createApiClient({
    baseUrl,
    getToken: () => null, // F02: the session's access token
    ready: startMocks ? ready : undefined,
  });
  return { api, ready };
}

// Chosen here, where API_MODE is a build-time constant, so a live build folds the mock side away entirely: the mock
// URL, the gate and the only path to the mocks — a lazy import (scripts/api-mode.mjs checks the output; lint allows
// the mocks only in ./mocks).
const app = createAppApi(
  API_MODE === "mock"
    ? {
        baseUrl: MOCK_BASE_URL,
        startMocks: () => import("./mocks").then((m) => m.startMocks()),
      }
    : { baseUrl: LIVE_BASE_URL },
);

export const api = app.api;
/** Starts the mock worker early in mock mode (providers.tsx); resolves at once in live mode. */
export const apiReady = app.ready;
