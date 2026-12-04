"use client";

// The mini-app's live socket (F05b, packages/live README). One live client for the app:
// - tickets go through the app's API client (the session's token; spectators get none);
// - the user's own state in a drop is the socket's `you` when it comes (F57, the owner's yes on 3 Dec: the server's
//   numbers on the phone stand in for a re-read). After a snapshot of a drop the user is in, or the user's own bid, the
//   store waits about a second for the `you` that follows: it came → its numbers are written into the cached
//   `/drops/{id}/me` and `/wallet` (F75 R1, `writeUserNumbers`, the one writer); it didn't → they are read (a snapshot's
//   at most once per 2.5 s per drop, skipping a read already on its way or just answered). A cancelled drop, or one the
//   funding gate stopped before 0.13.34 (POSTPONED, by its snapshot; the money moved; 0.5.0), is read after a random
//   0–10 s, so 10,000 rooms don't refetch in the same second (0.6.0, F05g; F75 R3 until request 026's final `you`);
// - a new client whenever the session's identity changes, because a socket keeps the identity of its ticket (SEC2,
//   F02d);
// - the contract's validator and loopback `ws:` (the local fake live server) only in development and mock builds.
import { queryKeys, type ApiClient, type ApiProblem } from "@drop/api";
import type { QueryKey } from "@tanstack/react-query";
import {
  LiveProvider,
  createLiveClient,
  createLiveLog,
  liveLogOn,
  type DropFacts,
  type LiveClient,
  type LiveClientOptions,
  type MessageValidator,
  type You,
} from "@drop/live";
import type { QueryClient } from "@tanstack/react-query";
import { createContext, useContext, useEffect, useSyncExternalStore, type ReactNode } from "react";
import { api, exposeLive, session } from "./api";
import { readLogOn } from "./read-log";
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

/**
 * A read the live socket owns while a screen follows the drop (the room, the waiting room; F57, the PM's rule 1): not
 * read again on a return or a reconnect, because the socket's snapshot and `you` bring the server's state then, and
 * the store reads REST when no `you` comes.
 */
export const SOCKET_OWNED_READ = {
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
  // Read on mount only without data (F75 R2): at the start every player's room mounts in the same second. A read that
  // a page turns on later (`enabled`) still goes out when its data is stale.
  refetchOnMount: false,
} as const;

/** Per drop, at most one refetch of the user's state this often (D8): a hot final phase can resync ~5 times a second. */
export const REFETCH_EVERY_MS = 2500;

/**
 * How long the store waits for the `you` that follows a snapshot of a joined drop or the user's bid before it reads
 * REST instead (F57: "a you that didn't arrive within ~1 s"). The contract sends it right after each snapshot and each
 * of the user's bids (it can even come first).
 */
export const YOU_WAIT_MS = 1000;

/** The statuses a closed drop's snapshot carries (ws `closed`'s ends). */
const CLOSED_STATUSES: ReadonlySet<string> = new Set(["CLOSED", "AWARDED", "NO_WINNER"]);

/**
 * After a cancel (or an old POSTPONED snapshot), the refetch waits a random delay below this (0.6.0: 0–2 s; F75 R3: 10 s,
 * so 10,000 players' drop/me and wallet reads spread over ten seconds until request 026's final `you` carries them).
 */
export const ENDED_REFETCH_SPREAD_MS = 10_000;

/**
 * Why the user's state in a drop is refetched (F57):
 * - `snapshot`: the throttle's first call after a snapshot: a read already on its way or answered within the window
 *   is this moment's answer, so it is skipped (the `you` that follows the snapshot carries the server's state);
 * - `latest`: the throttle's trailing call (another snapshot came within the window): always read, the state after it,
 *   cancelling an older read as before;
 * - `ended`: a cancel, or an old POSTPONED snapshot (the money moved): always read, cancelling an older read;
 * - `closed`: a drop the user is in closed: no money moved, but My drops' tab and `Me.pendingClaim` (a win) did;
 * - `you`: the `you` after a snapshot or the user's bid came: its numbers were written into the cache (`write`, F75 R1),
 *   so nothing is read or marked;
 * - `noYou`: the `you` after the user's bid didn't come within `YOU_WAIT_MS`: read REST, cancelling an older read.
 */
export type RefetchWhy = "snapshot" | "latest" | "ended" | "closed" | "you" | "noYou";

export interface AppLiveOptions {
  api: ApiClient;
  session: Pick<Session, "subscribe" | "getSnapshot" | "pending" | "onWork">;
  /** The user's state in a drop may be out of date: refetch it (invalidate; refetchUserState). */
  refetch: (dropId: string, why: RefetchWhy) => void;
  /** A `you`'s numbers, the server's: written into the cached user state (F75 R1, `writeUserNumbers`). Default: none. */
  write?: (dropId: string, numbers: UserNumbers) => void;
  /**
   * The socket said the drop's start or status changed, with the server's facts (F66b item 9; F71): the drop's own read
   * takes them (markDropChanged). Default: nothing.
   */
  dropChanged?: (dropId: string, facts: DropFacts) => void;
  /** Development / mock build: the validator (once loaded) and loopback `ws:`. */
  devTools: boolean;
  loadValidator?: () => Promise<MessageValidator>;
  /** Default createLiveClient; tests hand it a fake WebSocket. */
  createClient?: (options: LiveClientOptions) => LiveClient;
  /** The ended refetch's jitter source in [0, 1). Default Math.random. */
  random?: () => number;
  /** F62: the live log for staging (`?livelog=1`, any build), handed to every client made. Default: off. */
  log?: LiveClientOptions["log"];
}

export interface AppLive {
  /** The current client: a new one after every identity change. */
  getClient(): LiveClient;
  subscribe(listener: () => void): () => void;
  /** Follow the session (rebuild on identity changes); returns the stop. StrictMode-safe. */
  start(): () => void;
  /**
   * The user's bid in `dropId` was accepted at `seq` (its 201): wait `YOU_WAIT_MS` for the `you` that follows (its
   * `seq` at least this one). It came: REST only marked stale (`you`); it didn't: read (`noYou`).
   */
  expectYou(dropId: string, seq: number): void;
}

export function createAppLive({
  api,
  session,
  refetch,
  write,
  dropChanged,
  devTools,
  loadValidator,
  createClient = createLiveClient,
  random = Math.random,
  log,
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
  /** Drops whose cancel (or old POSTPONED snapshot) has been refetched: once each, however the client learnt of it. */
  const ended = new Set<string>();
  /** Drops the socket said the user is in (a snapshot's `isRegistered`): their close changes the user's lists (F57). */
  const joined = new Set<string>();
  /** Joined drops whose close has marked the user's lists: once each, from the event or a resync's snapshot. */
  const closed = new Set<string>();
  function markClosed(dropId: string) {
    if (closed.has(dropId)) return;
    closed.add(dropId);
    refetch(dropId, "closed");
  }
  /** The waits for a `you`; a hand-over drops them (the next identity's own snapshots start their own). */
  const youTimers = new Set<ReturnType<typeof setTimeout>>();
  /** After `YOU_WAIT_MS`: the drop's `you` (at `seq` or later) when it is on the phone, else null. */
  function awaitYou(dropId: string, seq: number, then: (you: You | null) => void) {
    const timer = setTimeout(() => {
      youTimers.delete(timer);
      const you = client.view(dropId).you;
      then(you !== null && you.seq >= seq ? you : null);
    }, YOU_WAIT_MS);
    youTimers.add(timer);
  }
  /** The `you` came: its numbers into the cache, nothing read (F75 R1). */
  function youCame(dropId: string, you: You) {
    write?.(dropId, you);
    refetch(dropId, "you");
  }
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
      log,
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
        if (!snapshot.isRegistered) return;
        // A close the event didn't bring (it came during a resync, or a card followed a drop that had just closed): the
        // user's lists moved all the same (review L1). Nothing of the money did, and no `you` follows a closed drop:
        // no wait for one, no read (F75 D7; staging 4 Dec 20:19:22, a wallet read 1.2 s after Home's card subscribed).
        if (CLOSED_STATUSES.has(snapshot.status)) return markClosed(dropId);
        // A `you` already here (it can overtake the snapshot) or one within `YOU_WAIT_MS`: the server's numbers.
        if (you !== null && you.seq >= snapshot.seq) return youCame(dropId, you);
        awaitYou(dropId, snapshot.seq, (came) => {
          if (ended.has(dropId)) return; // its cancel read it already
          if (came) youCame(dropId, came);
          else refetchSoon(dropId);
        });
      },
      onDropChanged: (dropId, facts) => dropChanged?.(dropId, facts),
      onEnd: (dropId, end) => {
        if (end.type === "cancelled")
          refetchEnded(dropId); // a postpone ends nothing (0.13.34)
        else if (end.type === "closed" && joined.has(dropId)) markClosed(dropId);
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
    for (const timer of youTimers) clearTimeout(timer);
    youTimers.clear();
    lastRefetch.clear();
    ended.clear();
    joined.clear();
    closed.clear();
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
    expectYou(dropId, seq) {
      awaitYou(dropId, seq, (came) => (came ? youCame(dropId, came) : refetch(dropId, "noYou")));
    },
  };
}

/**
 * `refetch` for the app: invalidate the drop's `GET /drops/{id}/me` and `GET /wallet` (with the ledger under it) when
 * no server numbers came, what is on screen read again at once (F57, one refresh per event; `RefetchWhy`):
 * - after a snapshot, a key already being read, or answered within `REFETCH_EVERY_MS` and not marked stale since, is
 *   left alone: a return's read, a bid's or a join's that just answered is this moment's answer;
 * - the trailing call and an end read as the app's writes do, cancelling an older read; an end also marks My drops
 *   (the drop changes tab);
 * - a close of a drop the user is in reads nothing of the money: My drops (the tab) is invalidated (read only where it
 *   shows), `/me` left alone (F75 R1);
 * - a `you` that came: nothing, its numbers were written (`writeUserNumbers`, F75 R1); a bid's `you` that didn't come
 *   reads them as a write does.
 */
export const refetchUserState =
  (queryClient: QueryClient, now: () => number = Date.now) =>
  (dropId: string, why: RefetchWhy) => {
    if (why === "closed") {
      void queryClient.invalidateQueries({ queryKey: queryKeys.myDropsRoot });
      return;
    }
    if (why === "you") return;
    const keys: QueryKey[] = [queryKeys.dropMe(dropId), queryKeys.wallet];
    for (const queryKey of keys) {
      if (why === "snapshot" && answersNow(queryClient, queryKey, now())) continue;
      void queryClient.invalidateQueries({ queryKey });
    }
    if (why === "ended") void queryClient.invalidateQueries({ queryKey: queryKeys.myDropsRoot });
  };

/**
 * The server's numbers for the user in a drop (F75 R1): a `you`'s, or a bid's 201 (`balanceAfterSantim` as
 * `balanceSantim`). Whole server values only: never a balance minus a fee, never a spend added up here.
 */
export interface UserNumbers {
  readonly balanceSantim?: number;
  readonly todaySpentSantim?: number;
  readonly dailyLimitSantim?: number;
  readonly isRegistered?: boolean;
  readonly entryPaidSantim?: number;
  readonly bidsUsed?: number;
  readonly spentSantim?: number;
  readonly nextBidNumber?: number | null;
  readonly nextFeeSantim?: number | null;
  readonly isLeader?: boolean;
  readonly maxBids?: number;
}

/** `GET /wallet`'s fields a `you` carries (the cap, waiting top-ups and room are read where they show). */
const WALLET_FIELDS = ["balanceSantim", "todaySpentSantim", "dailyLimitSantim"] as const;
/** `GET /drops/{id}/me`'s fields a `you` carries: all but the receipts (`bids`). */
const DROP_ME_FIELDS = [
  "isRegistered",
  "entryPaidSantim",
  "bidsUsed",
  "spentSantim",
  "nextBidNumber",
  "nextFeeSantim",
  "isLeader",
  "maxBids",
] as const;

type Patch = Record<string, unknown>;
const pick = (numbers: UserNumbers, fields: readonly (keyof UserNumbers)[]): Patch => {
  const patch: Patch = {};
  for (const field of fields) if (numbers[field] !== undefined) patch[field] = numbers[field];
  return patch;
};

/** Per query client: each key's last write, and when each key's latest read started (the query cache's `fetch`). */
interface Writes {
  written: Map<string, { at: number; patch: Patch }>;
  started: Map<string, number>;
}
const writesFor = new WeakMap<QueryClient, Writes>();

/**
 * The writes kept per query client, and once per client the rule that keeps them (F75 R1, newest wins): a read
 * requested at or before a key's last write takes that write's fields again when it answers, keeping the read's age.
 */
function writesOf(queryClient: QueryClient): Writes {
  let writes = writesFor.get(queryClient);
  if (writes) return writes;
  const state: Writes = (writes = { written: new Map(), started: new Map() });
  writesFor.set(queryClient, state);
  queryClient.getQueryCache().subscribe((event) => {
    if (event.type !== "updated") return;
    const { queryHash } = event.query;
    if (event.action.type === "fetch") {
      state.started.set(queryHash, Date.now());
      return;
    }
    if (event.action.type !== "success") return;
    const last = state.written.get(queryHash);
    const started = state.started.get(queryHash);
    const data = event.query.state.data as Patch | null | undefined;
    if (!last || started === undefined || started > last.at || data == null) return;
    if (Object.entries(last.patch).every(([field, value]) => data[field] === value)) return;
    queryClient.setQueryData(
      event.query.queryKey,
      { ...data, ...last.patch },
      { updatedAt: event.query.state.dataUpdatedAt },
    );
  });
  return writes;
}

/**
 * The one writer of the user's own numbers (F75 R1; F75b calls it too): the server's numbers go into the cached
 * `/wallet` and `/drops/{id}/me`, never marked stale, so no screen reads them again for an event (10,000 players), and a
 * write counts as an answer since the page opened (F57's read here). Only into what the cache holds: nothing is made
 * up. The receipts a `you` doesn't carry (`MyDropState.bids`: the bid log's "(you)", Help's receipts): when the written
 * `bidsUsed` runs past them, drop/me is also marked for the next screen that shows them (the live flow's reads are
 * gated: they don't react).
 */
export const writeUserNumbers = (queryClient: QueryClient) => {
  // Watching from now (the app makes it with its query client), so a read's start is known when a write comes.
  const writes = writesOf(queryClient);
  return (dropId: string, numbers: UserNumbers): void => {
    const at = Date.now();
    const write = (queryKey: QueryKey, patch: Patch) => {
      if (Object.keys(patch).length === 0) return;
      const query = queryClient.getQueryCache().find<Patch>({ queryKey, exact: true });
      const data = query?.state.data;
      if (!query || data == null) return;
      // A read on its way whose start wasn't seen began before this write.
      if (query.state.fetchStatus === "fetching" && !writes.started.has(query.queryHash)) {
        writes.started.set(query.queryHash, at - 1);
      }
      writes.written.set(query.queryHash, { at, patch });
      queryClient.setQueryData<Patch>(queryKey, { ...data, ...patch });
    };
    write(queryKeys.wallet, pick(numbers, WALLET_FIELDS));
    write(queryKeys.dropMe(dropId), pick(numbers, DROP_ME_FIELDS));
    const mine = queryClient.getQueryData<{ bids?: unknown }>(queryKeys.dropMe(dropId));
    if (
      typeof numbers.bidsUsed === "number" &&
      Array.isArray(mine?.bids) &&
      mine.bids.length < numbers.bidsUsed
    ) {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.dropMe(dropId),
        exact: true,
        refetchType: "none",
      });
    }
  };
};

/** How long an event's facts win over a re-read (F71): B31a's shared copy lags a change by up to 5 s, and a second. */
export const EVENT_WINS_MS = 6_000;

type Kept = { facts: DropFacts; at: number };
type DropRead = Record<string, unknown>;
const keptFor = new WeakMap<QueryClient, Map<string, Kept>>();
/** A close's AWARDED is met by what follows it (the prize delivered or forfeited, review C2). */
const SETTLED = new Set(["AWARDED", "FULFILLED", "FORFEITED"]);

/**
 * Whether a drop read says otherwise than the facts: the status as is (AWARDED met by a later FULFILLED or FORFEITED),
 * the times as instants; an equal value never does, whatever it reads as (review L4).
 */
const contradicts = (drop: DropRead, facts: DropFacts) =>
  Object.entries(facts).some(([key, value]) => {
    const read = drop[key];
    if (read === value) return false;
    if (key === "status") return !(value === "AWARDED" && SETTLED.has(String(read)));
    return value == null || read == null || Date.parse(String(read)) !== Date.parse(String(value));
  });

/**
 * The drop's own read takes the facts where it says otherwise (keeping the read's age: its other fields are as old),
 * never marked stale for them (F75 R1: no screen reads it again for an event). An event without facts (a resync's new
 * start, which a snapshot can't say as a move) has nothing to write: then it is marked for its next reader.
 */
function takeFacts(queryClient: QueryClient, dropId: string, facts: DropFacts) {
  const key = queryKeys.drop(dropId);
  const state = queryClient.getQueryState<DropRead>(key);
  if (state?.data && contradicts(state.data, facts)) {
    queryClient.setQueryData(key, { ...state.data, ...facts }, { updatedAt: state.dataUpdatedAt });
  }
  if (Object.keys(facts).length === 0) {
    void queryClient.invalidateQueries({ queryKey: key, exact: true, refetchType: "none" });
  }
}

/**
 * The facts kept per drop for this query client, and once per client the rule that keeps them: a drop read that
 * answers within `EVENT_WINS_MS` of the event and still says what the event changed (B31a's degraded case, or a read
 * already on its way when the event came, F66b L3) takes them again (F75 R1: never marked stale for them).
 */
function keptFacts(queryClient: QueryClient): Map<string, Kept> {
  let kept = keptFor.get(queryClient);
  if (kept) return kept;
  const facts = (kept = new Map<string, Kept>());
  keptFor.set(queryClient, facts);
  queryClient.getQueryCache().subscribe((event) => {
    if (event.type !== "updated" || event.action.type !== "success") return;
    const [root, dropId, part] = event.query.queryKey;
    const held =
      typeof dropId === "string" && root === "drop" && part === false && facts.get(dropId);
    const drop = event.query.state.data as DropRead | undefined;
    if (!held || Date.now() - held.at >= EVENT_WINS_MS || !drop || !contradicts(drop, held.facts))
      return;
    takeFacts(queryClient, dropId as string, held.facts);
  });
  return kept;
}

/**
 * A drop's start or status changed, with the server's own facts (the socket; F66b item 9, F71): its own read takes them
 * at once and keeps them over a re-read for `EVENT_WINS_MS` (drop-backend's 0.13.38: a socket event's own fields win),
 * never marked stale or read here (F75 R1: at 10,000 players no screen reads it again for an event; its lifetime and
 * the facts it holds decide). Never the user's own `/me` in the drop (review Q3).
 */
export const markDropChanged = (queryClient: QueryClient) => (dropId: string, facts: DropFacts) => {
  const kept = keptFacts(queryClient);
  const held = kept.get(dropId);
  const now = Date.now();
  const live = held && now - held.at < EVENT_WINS_MS ? held : undefined;
  if (Object.keys(facts).length === 0) {
    // A resync's new start, told without facts (a snapshot has no `postponedFromStartAt`): the server's newer word
    // ends any kept start, and the window isn't stamped again (review L2).
    const status = live?.facts.status;
    if (live) kept.set(dropId, { facts: status ? { status } : {}, at: live.at });
    takeFacts(queryClient, dropId, {});
    return;
  }
  const all = live ? { ...live.facts, ...facts } : facts;
  kept.set(dropId, { facts: all, at: now });
  takeFacts(queryClient, dropId, all);
};

/** The app's answers to the socket, in one place for the app and its test harness (review S3). */
export const appLiveCallbacks = (queryClient: QueryClient) => ({
  refetch: refetchUserState(queryClient),
  write: writeUserNumbers(queryClient),
  dropChanged: markDropChanged(queryClient),
});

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
  // F75 R7: off unless this visit asked with `?readlog=1`; the recorder is its own chunk. Read with
  // `window.__dropReadLog()` in the console.
  if (readLogOn()) void import("./read-log-record").then((read) => read.recordReads(queryClient));
  return createAppLive({
    api,
    session,
    ...appLiveCallbacks(queryClient),
    devTools: DEV_TOOLS,
    loadValidator,
    // F62: off unless this visit asked with `?livelog=1`; read with `window.__dropSocketLog()` in the console.
    log: liveLogOn() ? createLiveLog().push : undefined,
  });
}

const AppLiveContext = createContext<AppLive | null>(null);

/** The app's live store, for a write that waits for the socket's answer (the bid's `expectYou`); null outside one. */
export function useAppLive(): AppLive | null {
  return useContext(AppLiveContext);
}

/** Provides the store's current client to `useLiveDrop` (a new one after a rebuild: every consumer resubscribes). */
export function AppLiveProvider({ live, children }: { live: AppLive; children: ReactNode }) {
  useEffect(() => live.start(), [live]);
  // Mock builds only: Playwright follows drops through `window.__dropLive` (F06 adds the screens).
  useEffect(() => exposeLive?.(live), [live]);
  const client = useSyncExternalStore(live.subscribe, live.getClient, live.getClient);
  return (
    <AppLiveContext.Provider value={live}>
      <LiveProvider client={client}>{children}</LiveProvider>
    </AppLiveContext.Provider>
  );
}
