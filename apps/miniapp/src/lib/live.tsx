"use client";

// The mini-app's live socket (F05b, packages/live README). One live client for the app:
// - tickets go through the app's API client (the session's token; spectators get none);
// - the user's own state is refetched when the socket says it may be out of date: after a snapshot of a drop the user
//   is in (contract request 005) at most once per 2.5 s per drop, skipping a read already on its way or just answered
//   (F57: one refresh per event), and when a drop is cancelled or postponed (the money moved; 0.5.0) after a random
//   0–2 s, so thousands of rooms don't refetch in the same instant (0.6.0, F05g);
// - a new client whenever the session's identity changes, because a socket keeps the identity of its ticket (SEC2,
//   F02d);
// - the contract's validator and loopback `ws:` (the local fake live server) only in development and mock builds.
import { queryKeys, type ApiClient, type ApiProblem } from "@drop/api";
import type { QueryKey } from "@tanstack/react-query";
import {
  LiveProvider,
  createLiveClient,
  type LiveClient,
  type LiveClientOptions,
  type MessageValidator,
} from "@drop/live";
import type { QueryClient } from "@tanstack/react-query";
import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { api, exposeLive, session } from "./api";
import type { Session } from "./session";

/**
 * Development or a mock build (F05b D1, D2). Both are inlined at build time and compared here, in this module, so a
 * live build folds every branch on them away (scripts/api-mode.mjs checks the output for the validator and the URL).
 */
const DEV_TOOLS =
  process.env.NODE_ENV === "development" || process.env.NEXT_PUBLIC_API_MODE === "mock";

/** The validator (ajv + the schema, ≈ 43 kB gz) as its own chunk, loaded when the store starts (an effect). */
const loadValidator = DEV_TOOLS
  ? () => import("@drop/live/validate").then((m) => m.createSchemaValidator())
  : undefined;

/** Per drop, at most one refetch of the user's state this often (D8): a hot final phase can resync ~5 times a second. */
export const REFETCH_EVERY_MS = 2500;

/** After a cancel or postpone, the refetch waits a random delay below this (contract 0.6.0: 0–2 s). */
export const ENDED_REFETCH_SPREAD_MS = 2000;

/**
 * Why the user's state in a drop is refetched (F57):
 * - `snapshot`: the throttle's first call after a snapshot: a read already on its way or answered within the window
 *   is this moment's answer, so it is skipped (the `you` that follows the snapshot carries the server's state);
 * - `latest`: the throttle's trailing call (another snapshot came within the window): always read, the state after it,
 *   cancelling an older read as before;
 * - `ended`: a cancel or postpone (the money moved): always read, cancelling an older read;
 * - `closed`: a drop the user is in closed: no money moved, but My drops' tab and `Me.pendingClaim` (a win) did.
 */
export type RefetchWhy = "snapshot" | "latest" | "ended" | "closed";

export interface AppLiveOptions {
  api: ApiClient;
  session: Pick<Session, "subscribe" | "getSnapshot" | "pending" | "onWork">;
  /** The user's state in a drop may be out of date: refetch it (invalidate; refetchUserState). */
  refetch: (dropId: string, why: RefetchWhy) => void;
  /** Development / mock build: the validator (once loaded) and loopback `ws:`. */
  devTools: boolean;
  loadValidator?: () => Promise<MessageValidator>;
  /** Default createLiveClient; tests hand it a fake WebSocket. */
  createClient?: (options: LiveClientOptions) => LiveClient;
  /** The ended refetch's jitter source in [0, 1). Default Math.random. */
  random?: () => number;
}

export interface AppLive {
  /** The current client: a new one after every identity change. */
  getClient(): LiveClient;
  subscribe(listener: () => void): () => void;
  /** Follow the session (rebuild on identity changes); returns the stop. StrictMode-safe. */
  start(): () => void;
}

export function createAppLive({
  api,
  session,
  refetch,
  devTools,
  loadValidator,
  createClient = createLiveClient,
  random = Math.random,
}: AppLiveOptions): AppLive {
  const listeners = new Set<() => void>();
  const lastRefetch = new Map<string, number>();
  const trailing = new Map<string, ReturnType<typeof setTimeout>>();

  function refetchNow(dropId: string, why: RefetchWhy) {
    clearTimeout(trailing.get(dropId));
    trailing.delete(dropId);
    lastRefetch.set(dropId, Date.now());
    refetch(dropId, why);
  }
  /** Drops whose cancel or postpone has been refetched: once each, however the client learnt of it. */
  const ended = new Set<string>();
  /** Drops the socket said the user is in (a snapshot's `isRegistered`): their close changes the user's lists (F57). */
  const joined = new Set<string>();
  /** The ended refetches still waiting out their jitter; a hand-over drops them (the next identity refetches its own). */
  const endedTimers = new Set<ReturnType<typeof setTimeout>>();
  function refetchEnded(dropId: string) {
    if (ended.has(dropId)) return;
    ended.add(dropId);
    const delayMs = Math.floor(random() * ENDED_REFETCH_SPREAD_MS);
    if (delayMs <= 0) return refetchNow(dropId, "ended");
    const timer = setTimeout(() => {
      endedTimers.delete(timer);
      refetchNow(dropId, "ended");
    }, delayMs);
    endedTimers.add(timer);
  }
  /** The first at once; within the window, one more at its end (the latest state), never more. */
  function refetchSoon(dropId: string) {
    const wait = (lastRefetch.get(dropId) ?? -Infinity) + REFETCH_EVERY_MS - Date.now();
    if (wait <= 0) return refetchNow(dropId, "snapshot");
    if (!trailing.has(dropId))
      trailing.set(
        dropId,
        setTimeout(() => refetchNow(dropId, "latest"), wait),
      );
  }

  // Loaded once, from start() (an effect: never during a render or the static export's prerender). Messages that
  // arrive before it has loaded (well under a second) go unchecked.
  let validator: MessageValidator | null = null;
  let validatorRequested = false;
  function requestValidator() {
    if (!devTools || !loadValidator || validatorRequested) return;
    validatorRequested = true;
    loadValidator().then(
      (loaded) => (validator = loaded),
      (error: unknown) =>
        console.error(`[live] the contract validator didn't load (${(error as Error)?.name})`),
    );
  }

  const make = () =>
    createClient({
      api,
      allowLoopbackWs: devTools,
      // 0.13.0 (B21): no spectator tickets. Signed out (no telebirr here) or a failed sign-in → no ticket until the
      // session's next work (a retry, a sign-in) brings one; signing in or a refresh waits (`waitForSession`).
      hasSession: () => {
        const { status } = session.getSnapshot();
        return status !== "anonymous" && status !== "error";
      },
      waitForSession: () => session.pending(), // a slow sign-in or refresh isn't a dead network (F05d)
      onSessionWork: (began) => session.onWork(began), // nor a short one (F05f)
      validate: devTools ? (message) => validator?.(message) ?? null : undefined,
      onSnapshot: (dropId, snapshot, you) => {
        // An end the event didn't bring (it came during a resync): the money moved all the same.
        if (snapshot.status === "CANCELLED" || snapshot.status === "POSTPONED") {
          return refetchEnded(dropId);
        }
        if (snapshot.isRegistered) joined.add(dropId);
        // Only a drop the user is in: an ended drop's public snapshot (a card's, a result's) moves nothing of theirs (F57).
        if (you === null && snapshot.isRegistered) refetchSoon(dropId);
      },
      onEnd: (dropId, end) => {
        if (end.type === "cancelled" || end.type === "postponed") refetchEnded(dropId);
        else if (end.type === "closed" && joined.has(dropId)) refetch(dropId, "closed");
      },
      // The session layer owns a refusal (D4): its fetch already refreshed a 401; there is no screen for a 403 yet.
      onTicketError: (problem: ApiProblem) =>
        console.warn(
          `[live] ticket refused: ${problem.code}${"status" in problem && problem.status ? ` (${problem.status})` : ""}`,
        ),
    });

  let client = make();
  let identity = session.getSnapshot().identity;

  /**
   * A new identity (session.ts: a refused refresh, a fall to anonymous, a sign-in after anonymous or an error): the
   * next ticket may be someone else's, so a new client. It changes when the hand-over begins; a ticket asked for
   * while signing in waits for the sign-in (`getToken`), so the new client's is already the next identity's.
   */
  function follow() {
    const next = session.getSnapshot().identity;
    if (next === identity) return;
    identity = next;
    const old = client;
    client = make();
    old.close();
    for (const timer of trailing.values()) clearTimeout(timer);
    trailing.clear();
    for (const timer of endedTimers) clearTimeout(timer);
    endedTimers.clear();
    lastRefetch.clear();
    ended.clear();
    joined.clear();
    for (const listener of [...listeners]) listener();
  }

  return {
    getClient: () => client,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    start() {
      requestValidator();
      follow(); // a change between creation and now
      return session.subscribe(follow);
    },
  };
}

/**
 * `refetch` for the app: invalidate (never patch) the drop's `GET /drops/{id}/me` and `GET /wallet` (with the ledger
 * under it), what is on screen read again at once (F57, one refresh per event; `RefetchWhy`):
 * - after a snapshot, a key already being read, or answered within `REFETCH_EVERY_MS` and not marked stale since, is
 *   left alone: a return's read, a bid's or a join's that just answered is this moment's answer;
 * - the trailing call and an end read as the app's writes do, cancelling an older read; an end also marks My drops
 *   (the drop changes tab);
 * - a close of a drop the user is in reads nothing of the money: My drops (the tab) is invalidated, and `/me` (a win's
 *   `pendingClaim`) marked stale for its next reader.
 */
export const refetchUserState =
  (queryClient: QueryClient, now: () => number = Date.now) =>
  (dropId: string, why: RefetchWhy) => {
    if (why === "closed") {
      void queryClient.invalidateQueries({ queryKey: queryKeys.myDropsRoot });
      void queryClient.invalidateQueries({ queryKey: queryKeys.me, refetchType: "none" });
      return;
    }
    const keys: QueryKey[] = [queryKeys.dropMe(dropId), queryKeys.wallet];
    for (const queryKey of keys) {
      if (why === "snapshot" && answersNow(queryClient, queryKey, now())) continue;
      void queryClient.invalidateQueries({ queryKey });
    }
    if (why === "ended") void queryClient.invalidateQueries({ queryKey: queryKeys.myDropsRoot });
  };

/** The key's read is on its way, or answered within the throttle's window and not marked stale since (F57). */
function answersNow(queryClient: QueryClient, queryKey: QueryKey, nowMs: number): boolean {
  const state = queryClient.getQueryState(queryKey);
  if (!state) return false;
  if (state.fetchStatus === "fetching") return true;
  return (
    !state.isInvalidated &&
    state.dataUpdatedAt > 0 &&
    nowMs - state.dataUpdatedAt < REFETCH_EVERY_MS
  );
}

/** The app's live store: the app's API client and session, its query client for the refetch. */
export function createMiniappLive(queryClient: QueryClient): AppLive {
  return createAppLive({
    api,
    session,
    refetch: refetchUserState(queryClient),
    devTools: DEV_TOOLS,
    loadValidator,
  });
}

/** Provides the store's current client to `useLiveDrop` (a new one after a rebuild: every consumer resubscribes). */
export function AppLiveProvider({ live, children }: { live: AppLive; children: ReactNode }) {
  useEffect(() => live.start(), [live]);
  // Mock builds only: Playwright follows drops through `window.__dropLive` (F06 adds the screens).
  useEffect(() => exposeLive?.(live), [live]);
  const client = useSyncExternalStore(live.subscribe, live.getClient, live.getClient);
  return <LiveProvider client={client}>{children}</LiveProvider>;
}
