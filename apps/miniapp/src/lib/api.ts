// The mini-app's one API client (ADR-F02) and its session (F02b). In mock mode every request waits for F01c's MSW
// mocks to start in the browser (F01d) and the telebirr bridge is the mock; in live mode it talks to drop-backend
// through telebirr's real bridge.
import { MOCK_BASE_URL, createApiClient, type ApiClient } from "@drop/api";
import type { LiveClient } from "@drop/live";
import { createTelebirrBridge, findNativeBridge, type TelebirrBridge } from "@drop/telebirr";
import { MOCK_TELEBIRR_KEY } from "./mock-preset";
import { createSession, type Session, type SessionChannel } from "./session";

export type ApiMode = "mock" | "live";

/** Inlined at build time by next.config.ts ("mock" or "live"): a live build drops every mock branch below. */
export const API_MODE: ApiMode = process.env.NEXT_PUBLIC_API_MODE === "mock" ? "mock" : "live";

/** drop-backend in live mode; the contract's local server unless configured (F12 pins production). */
const LIVE_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000/v1";

export interface AppApi {
  api: ApiClient;
  /** Resolves once requests can be answered: the mock worker started (mock), at once (live). */
  ready(): Promise<void>;
  /** The signed-in user (or none): `api` reads its token from here and refreshes through it. */
  session: Session;
}

export interface AppApiOptions {
  baseUrl: string;
  /** Mock mode: every request (sign-in included) waits for it; started once, a failed start is tried again. */
  startMocks?: () => Promise<void>;
  /** The telebirr bridge for this build. */
  loadBridge: () => Promise<TelebirrBridge>;
  /** Where the session is kept across reloads. Default: sessionStorage (none while prerendering). */
  storage?: () => Storage | undefined;
  /**
   * Where the refresh token is kept between launches (F63, "Stay signed in"). Default: localStorage (none while
   * prerendering); unused inside telebirr.
   */
  keep?: () => Storage | undefined;
  /** One refresh at a time across this browser's tabs (F63). Default: the Web Locks API; without one nothing is kept. */
  lock?: <T>(run: () => Promise<T>) => Promise<T>;
  /**
   * This app's tabs talking (F70: a log out ends the other tabs at once). Default: `BroadcastChannel`; null: none (the
   * tests' default, so test threads never talk).
   */
  channel?: SessionChannel | null;
  /** The network. Default: the global fetch, looked up per request (MSW's interceptor sees it). */
  send?: (request: Request) => Promise<Response>;
  /**
   * The mock world's (F33a D3): a user inside the mock telebirr, whom the session signs in through it by itself
   * (createSession's `insideTelebirr`). Only the mock build and the tests set it; a live build never does (phase 1).
   */
  insideTelebirr?: boolean;
}

/**
 * The Web Locks API's one lock for the session's refreshes (Chrome 69+, Safari 15.4+). Where it's missing, none: the
 * session then keeps nothing between launches (F63, review SEC2: tabs can't share a token safely without it).
 */
function browserLock(): (<T>(run: () => Promise<T>) => Promise<T>) | undefined {
  if (typeof navigator === "undefined" || !navigator.locks) return undefined;
  const locks = navigator.locks;
  return (run) => locks.request("drop.session.refresh", run);
}

/**
 * The browser's channel between this app's tabs (F70, F63 D7), opened when the session subscribes: on a page that can
 * keep a token (outside telebirr, with Web Locks), at boot; never inside telebirr or without locks (review Q4). Where
 * `BroadcastChannel` is missing, none: the other tabs sign out at their next request, as before.
 */
function browserChannel(): SessionChannel | null {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") return null;
  let opened: BroadcastChannel | null = null;
  const open = () => (opened ??= new BroadcastChannel("drop.session"));
  return {
    post: (message) => open().postMessage(message),
    subscribe: (listener) => {
      const onMessage = (event: MessageEvent) => listener(event.data);
      open().addEventListener("message", onMessage);
      return () => opened?.removeEventListener("message", onMessage);
    },
  };
}

/**
 * The client, its ready gate and its session. Two clients share the gate: `api` (bearer token from the session, a
 * 401 refreshes once) and the session's own auth client (no token, no refresh) for `/auth/telebirr` and
 * `/auth/refresh` only.
 */
export function createAppApi({
  baseUrl,
  startMocks,
  loadBridge,
  storage = () => (typeof window === "undefined" ? undefined : window.sessionStorage),
  // F63 ("Stay signed in"): the kept refresh token alone, handed to the session (review SEC4: one line, not the file).
  // eslint-disable-next-line no-restricted-properties
  keep = () => (typeof window === "undefined" ? undefined : window.localStorage),
  lock = browserLock(),
  channel = browserChannel(),
  send = (request) => globalThis.fetch(request),
  insideTelebirr = false,
}: AppApiOptions): AppApi {
  let starting: Promise<void> | undefined;
  const ready = (): Promise<void> => {
    if (!startMocks) return Promise.resolve();
    starting ??= startMocks().catch((error: unknown) => {
      starting = undefined;
      throw error;
    });
    return starting;
  };
  const gate = startMocks ? ready : undefined;
  // Live mode never sends what the real server hasn't built (F23, the contract's marks); the mocks answer it all.
  const gateUnimplemented = !startMocks;
  const authApi = createApiClient({
    baseUrl,
    getToken: () => null,
    ready: gate,
    fetch: send,
    gateUnimplemented,
  });
  const session = createSession({
    authApi,
    baseUrl,
    loadBridge,
    storage,
    keep,
    lock,
    channel,
    send,
    insideTelebirr,
  });
  const api = createApiClient({
    baseUrl,
    getToken: () => session.getToken(),
    ready: gate,
    fetch: (request) => session.fetch(request),
    gateUnimplemented,
  });
  return { api, ready, session };
}

// Chosen here, where API_MODE is a build-time constant, so a live build folds the mock side away entirely: the mock
// URL, the gate, the mock bridge and the only path to them — a lazy import (scripts/api-mode.mjs checks the output;
// lint allows the mocks only in ./mocks). The bridge never depends on isInTelebirr() at runtime (F02b plan, 7).
/** The telebirr bridge for this build: the session signs in with it; F07's top-up hands off to it. */
export const loadTelebirr: () => Promise<TelebirrBridge> =
  API_MODE === "mock"
    ? () => import("./mocks").then((m) => m.mockTelebirr())
    : async () => createTelebirrBridge(findNativeBridge());

/** What Playwright's live handle needs from the app's live store (src/lib/live.tsx). */
export interface LiveHandle {
  getClient(): LiveClient;
  subscribe(listener: () => void): () => void;
}

/**
 * Mock builds only (F05b): hands the app's live store to Playwright as `window.__dropLive` (follow a drop, read its
 * view) until F06's screens follow drops themselves. Returns the undo. Null in a live build, which drops ./mocks.
 */
export const exposeLive: ((live: LiveHandle) => () => void) | null =
  API_MODE === "mock"
    ? (live) => {
        let undo: (() => void) | undefined;
        let gone = false;
        import("./mocks").then(
          (m) => {
            if (!gone) undo = m.exposeLive(live);
          },
          (error: unknown) => console.error("The mock live handle didn't load:", error),
        );
        return () => {
          gone = true;
          undo?.();
        };
      }
    : null;

/**
 * Mock builds only (F06e): the live room's demo panel (src/lib/live-demo), for src/lib/live-demo-slot.tsx. Null in a
 * live build, which drops the panel with this branch (scripts/api-mode.mjs checks the output for its marker).
 */
export const loadLiveDemo: (() => Promise<typeof import("./live-demo/panel")>) | null =
  API_MODE === "mock" ? () => import("./live-demo/panel") : null;

/** The base every request of `api` goes to: the fairness page's public links are built on it too (F10b D5). */
export const API_BASE_URL = API_MODE === "mock" ? MOCK_BASE_URL : LIVE_BASE_URL;

/**
 * The tab's mock preset puts it outside telebirr (MOCK_TELEBIRR_KEY, set by e2e before the page loads; from its own
 * module, so no mock code reaches a live build).
 */
function mockOutsideTelebirr(): boolean {
  try {
    return (
      typeof window !== "undefined" &&
      window.sessionStorage.getItem(MOCK_TELEBIRR_KEY) === "outside"
    );
  } catch {
    return false; // blocked storage: the mock world's default
  }
}

const app = createAppApi(
  API_MODE === "mock"
    ? {
        baseUrl: API_BASE_URL,
        startMocks: () => import("./mocks").then((m) => m.startMocks()),
        loadBridge: loadTelebirr,
        // The mock world is inside the mock telebirr, unless the tab's preset puts it outside (a phase-1 build, F33a):
        // then the session is phase 1's, the refresh token kept between launches included (F63).
        insideTelebirr: !mockOutsideTelebirr(),
      }
    : { baseUrl: API_BASE_URL, loadBridge: loadTelebirr },
);

export const api = app.api;
/** Starts the mock worker early in mock mode (providers.tsx); resolves at once in live mode. */
export const apiReady = app.ready;
/** The session: providers.tsx starts it; screens read it with useSession(). */
export const session = app.session;
