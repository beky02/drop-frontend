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

export function createAppApi({
  mode,
  liveBaseUrl,
  startMocks,
}: {
  mode: ApiMode;
  liveBaseUrl: string;
  startMocks?: () => Promise<void>;
}): AppApi {
  let starting: Promise<void> | undefined;
  const ready = (): Promise<void> => {
    if (mode !== "mock" || !startMocks) return Promise.resolve();
    // Started once; a failed start (no service worker…) is tried again by the next request.
    starting ??= startMocks().catch((error: unknown) => {
      starting = undefined;
      throw error;
    });
    return starting;
  };
  const api = createApiClient({
    baseUrl: mode === "mock" ? MOCK_BASE_URL : liveBaseUrl,
    getToken: () => null, // F02: the session's access token
    ready: mode === "mock" ? ready : undefined,
  });
  return { api, ready };
}

const app = createAppApi({
  mode: API_MODE,
  liveBaseUrl: LIVE_BASE_URL,
  // The only path to the mocks: a lazy import inside a branch a live build folds away (scripts/api-mode.mjs
  // checks the output; lint allows the mocks only in ./mocks).
  startMocks: API_MODE === "mock" ? () => import("./mocks").then((m) => m.startMocks()) : undefined,
});

export const api = app.api;
/** Warm-up for the providers: starts the mock worker early in mock mode, a no-op in live mode. */
export const apiReady = app.ready;
