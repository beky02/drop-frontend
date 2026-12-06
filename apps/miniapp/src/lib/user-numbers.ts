// F75 R1: the one writer of the server's numbers and facts (the architecture review for 10,000 players, §4.1): the
// user's own numbers, and a drop's start and status into its read and the lists' rows (F71's `markDropChanged`, moved
// here from lib/live.tsx with F75 to keep it out of every page's first load). The server's
// numbers (a `you`, a bid's 201) go into the cached `/wallet` and `/drops/{id}/me` instead of marking them stale, so no
// screen reads them again for an event. Its own module: the live store loads it when it starts (lib/live.tsx), and the
// bid's 201 reaches it through the store (`AppLive.write`): no page imports it statically, so it stays out of every first
// load (F76: the 290 kB gate). The refetch rule after socket events (`refetchUserState`) lives here too. F75b calls it.
import { queryKeys } from "@drop/api";
import type { DropFacts } from "@drop/live";
import type { Query, QueryClient, QueryKey } from "@tanstack/react-query";
import { REFETCH_EVERY_MS, type RefetchWhy } from "./refetch";
import { readLogOn } from "./read-log";

/** The lists that show a drop as a row: Home's and Drops' tabs (`DropSummary.id`), My drops (`MyDropRow.dropId`). */
const LIST_ROOTS: ReadonlySet<unknown> = new Set(["drops", "myDrops"]);

/**
 * The server's numbers for the user in a drop: a `you`'s, or a bid's 201 (`balanceAfterSantim` as `balanceSantim`).
 * Whole server values only: never a balance minus a fee, never a spend added up here.
 */
export interface UserNumbers {
  /** The bid sequence these numbers follow (a `you`'s seq, a 201's `seq`): an older one never writes over a newer one. */
  readonly seq?: number;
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

/** Per query client, each drop's newest seq written (the contract: never apply a `you` older than the last one). */
const newestFor = new WeakMap<QueryClient, Map<string, number>>();

/**
 * Writes the numbers into what the cache holds (nothing is made up), never marked stale; a write counts as an answer
 * since the page opened (F57's read here). Newest wins: numbers older than the drop's newest seq written are dropped;
 * a read of the same key already on its way was requested before this write, so it is cancelled (it can't answer over
 * it), the write lands once it has stopped, and a screen holding that read gets a new one, made after the write, for
 * the fields a `you` doesn't carry (the wallet's top-up room, the receipts; review M1). The receipts a `you`
 * doesn't carry (`MyDropState.bids`: the bid log's "(you)", Help's receipts): when the written `bidsUsed` runs past them,
 * drop/me is also marked for the next screen that shows them (the live flow's reads are gated: they don't react).
 */
export const writeUserNumbers =
  (queryClient: QueryClient) =>
  (dropId: string, numbers: UserNumbers): void => {
    let newest = newestFor.get(queryClient);
    if (!newest) newestFor.set(queryClient, (newest = new Map()));
    if (numbers.seq !== undefined) {
      if (numbers.seq < (newest.get(dropId) ?? -Infinity)) return;
      newest.set(dropId, numbers.seq);
    }
    const write = (
      queryKey: QueryKey,
      fields: readonly (keyof UserNumbers)[],
      after?: () => void,
    ) => {
      const patch: Patch = {};
      for (const field of fields) if (numbers[field] !== undefined) patch[field] = numbers[field];
      const query = queryClient.getQueryCache().find<Patch>({ queryKey, exact: true });
      if (!query?.state.data || Object.keys(patch).length === 0) return;
      const land = () => {
        const data = queryClient.getQueryData<Patch>(queryKey);
        if (data) queryClient.setQueryData<Patch>(queryKey, { ...data, ...patch });
        after?.();
      };
      if (query.state.fetchStatus === "fetching") {
        void queryClient
          .cancelQueries({ queryKey, exact: true })
          .then(land)
          .then(() => queryClient.refetchQueries({ queryKey, exact: true, type: "active" }));
      } else land();
    };
    write(queryKeys.wallet, WALLET_FIELDS);
    write(queryKeys.dropMe(dropId), DROP_ME_FIELDS, () => {
      const bids = queryClient.getQueryData<{ bids?: unknown }>(queryKeys.dropMe(dropId))?.bids;
      if (
        typeof numbers.bidsUsed === "number" &&
        Array.isArray(bids) &&
        bids.length < numbers.bidsUsed
      ) {
        void queryClient.invalidateQueries({
          queryKey: queryKeys.dropMe(dropId),
          exact: true,
          refetchType: "none",
        });
      }
    });
  };

/**
 * The drop's rows in the cached lists take the facts where they say otherwise, only the fields a row has, keeping each
 * list's age, never marked stale (F75 R1; F75b R5: an ended drop's card leaves Live without a re-read). No row is made
 * up. `only`: one list (a re-read that just answered), else every list.
 */
export function patchRows(
  queryClient: QueryClient,
  dropId: string,
  facts: DropFacts,
  only?: { queryKey: QueryKey },
) {
  const row = (item: DropRead | null) => {
    if (!item || (item.id !== dropId && item.dropId !== dropId)) return item;
    const fields = Object.entries(facts).filter(
      ([key, value]) => key in item && contradicts(item, { [key]: value }),
    );
    return fields.length ? { ...item, ...Object.fromEntries(fields) } : item;
  };
  type Page = { items?: (DropRead | null)[] } | null;
  const page = (data: Page) =>
    data?.items?.some((item) => row(item) !== item)
      ? { ...data, items: data.items.map(row) }
      : data;
  const lists = only
    ? [only]
    : queryClient
        .getQueryCache()
        .findAll({ predicate: ({ queryKey }) => LIST_ROOTS.has(queryKey[0]) });
  for (const { queryKey } of lists) {
    const state = queryClient.getQueryState<Page & { pages?: Page[] }>(queryKey);
    const data = state?.data;
    if (!state || !data) continue;
    const next = data.pages
      ? data.pages.some((one) => page(one) !== one)
        ? { ...data, pages: data.pages.map(page) }
        : data
      : page(data);
    if (next !== data) queryClient.setQueryData(queryKey, next, { updatedAt: state.dataUpdatedAt });
  }
}

/**
 * F75 R7: the read log, when this visit asked for it with `?readlog=1` (read-log.ts), as its own chunk; read with
 * `window.__dropReadLog()` in the console. Called once the live store has loaded this chunk (its start), so reads already
 * on their way then show as `before`.
 */
export function startReadLog(queryClient: QueryClient): void {
  if (readLogOn())
    void import("./read-log-record").then(
      (read) => read.recordReads(queryClient),
      () => {}, // offline: no log this visit
    );
}

/**
 * How long an event's facts win over a re-read (F71): B31a's shared copy lags a change by up to 5 s, and a second. Over
 * when either clock says so: the monotonic one (F12i L1: a phone's clock set back doesn't stretch it) or the wall clock
 * (review L6: the monotonic one stops while an Android phone sleeps). Timed from when a read was sent (F71 C1: a read
 * sent before the event, or in its window, is an older copy however late it answers).
 */
export const EVENT_WINS_MS = 6_000;

/** A moment on both clocks: `performance.now()`, `Date.now()`. */
type Stamp = readonly [monotonic: number, wall: number];
const stamp = (): Stamp => [performance.now(), Date.now()];
/** `to` is within the window of `from` on both clocks. */
const within = (from: Stamp, to: Stamp) =>
  to[0] - from[0] < EVENT_WINS_MS && to[1] - from[1] < EVENT_WINS_MS;

/** `at`: the event's moment. */
type Kept = { facts: DropFacts; at: Stamp };
/** When each read was sent (the query cache's `fetch`, F71 C1). */
const sentAt = new WeakMap<Query, Stamp>();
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
    if (event.type !== "updated") return;
    if (event.action.type === "fetch") return void sentAt.set(event.query, stamp());
    if (event.action.type !== "success") return;
    const [root, dropId, part] = event.query.queryKey;
    // Sent within the event's window (or before it): an older copy than the event. A write (`manual`) is now's, and
    // leaves a read on its way its own time.
    let sent = stamp();
    if (!event.action.manual) {
      sent = sentAt.get(event.query) ?? sent;
      sentAt.delete(event.query);
    }
    const older = (held: Kept) => within(held.at, sent);
    // A list read that answers within the window and still shows an old row takes the facts again (newest wins).
    if (LIST_ROOTS.has(root)) {
      for (const [id, held] of facts)
        if (older(held)) patchRows(queryClient, id, held.facts, event.query);
      return;
    }
    const held =
      typeof dropId === "string" && root === "drop" && part === false && facts.get(dropId);
    const drop = event.query.state.data as DropRead | undefined;
    if (!held || !older(held) || !drop || !contradicts(drop, held.facts)) return;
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
  const now = stamp();
  const live = held && within(held.at, now) ? held : undefined;
  // Reads already on their way before the watch began: sent by now at the latest (F71 C1).
  for (const query of queryClient.getQueryCache().getAll())
    if (query.state.fetchStatus === "fetching" && !sentAt.has(query)) sentAt.set(query, now);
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
  patchRows(queryClient, dropId, all);
};

/**
 * `refetch` for the app (in this chunk since F76: out of every first load): invalidate the drop's `GET /drops/{id}/me` and `GET /wallet` (with the ledger under it) when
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
