// F75 R7: the read log itself, its own chunk (loaded only once `?readlog=1` turned it on): every API read TanStack Query
// starts, with its key, how many screens hold it and what started it, so a staging run shows why each read happened
// (the 4 Dec run's unexplained bursts). The last 500 in memory, never sent; never an answer's data. Read it with
// `window.__dropReadLog()` (a copy) or `window.__dropReadLog.text()` (one line per read) in the console.
import { focusManager, onlineManager, type QueryClient } from "@tanstack/react-query";

/**
 * What started a read, as the query cache shows it at the moment:
 * - `first`: no answer yet; `invalidated`: something marked it; `mount`: a screen began reading it just now;
 * - `focus`, `reconnect`: a return to the app, the network back; `interval`: a screen that asks again on a timer;
 * - `more`: the next page of a list; `refetch`: anything else (a screen's own refetch, Try again).
 */
export type ReadCause =
  | "first"
  | "invalidated"
  | "mount"
  | "focus"
  | "reconnect"
  | "interval"
  | "more"
  | "refetch"
  | "before";

export interface ReadLogEntry {
  /** Ms since the epoch. */
  at: number;
  /** The query key, as JSON; 6 or more digits in a row, separators allowed (a phone number someone typed), hidden. */
  key: string;
  /** How many screens hold the read when it starts. */
  screens: number;
  cause: ReadCause;
}

export type ReadLogReader = (() => ReadLogEntry[]) & { text(): string };

declare global {
  interface Window {
    __dropReadLog?: ReadLogReader;
  }
}

/** Within this long of a screen's mount, a focus or the network's return, a read counts as started by it. */
const SAME_MOMENT_MS = 50;

/** Six or more digits, with or without spaces, dashes, dots or brackets between them (`+251-911-234-567`; review SEC1). */
const DIGITS = /[+(]?\d[\d\s\-().]*\d/g;
const keyText = (queryKey: readonly unknown[]) =>
  JSON.stringify(queryKey).replace(DIGITS, (run) =>
    run.replace(/\D/g, "").length >= 6 ? "…" : run,
  );

const line = ({ at, cause, screens, key }: ReadLogEntry) =>
  `${new Date(at).toISOString()} ${cause} screens=${screens} ${key}`;

/** The clients recorded: one recorder each (React's StrictMode makes the app's store twice in development). */
const recorded = new WeakSet<QueryClient>();

/** Records the client's reads from now (reads already on their way show as `before`) and puts the accessor on `window`. */
export function recordReads(queryClient: QueryClient, limit = 500): void {
  if (recorded.has(queryClient)) return;
  recorded.add(queryClient);
  const entries: ReadLogEntry[] = [];
  const push = (entry: ReadLogEntry) => {
    if (entries.push(entry) > limit) entries.shift();
  };
  const cache = queryClient.getQueryCache();
  const mountedAt = new Map<string, number>();
  let focusedAt = -Infinity;
  let onlineAt = -Infinity;
  focusManager.subscribe((focused) => {
    if (focused) focusedAt = Date.now();
  });
  onlineManager.subscribe((online) => {
    if (online) onlineAt = Date.now();
  });
  const now = Date.now();
  for (const query of cache.getAll()) {
    if (query.state.fetchStatus !== "fetching") continue;
    push({
      at: now,
      key: keyText(query.queryKey),
      screens: query.getObserversCount(),
      cause: "before",
    });
  }
  cache.subscribe((event) => {
    if (event.type === "observerAdded") {
      mountedAt.set(event.query.queryHash, Date.now());
      return;
    }
    if (event.type !== "updated" || event.action.type !== "fetch") return;
    const { query } = event;
    const at = Date.now();
    const asksAgain = query.observers.some((observer) => {
      const every = observer.options.refetchInterval;
      return typeof every === "function" || (typeof every === "number" && every > 0);
    });
    const more = (event.action.meta as { fetchMore?: unknown } | undefined)?.fetchMore;
    const entry = { at, key: keyText(query.queryKey), screens: query.getObserversCount() };
    const seen: ReadCause | null =
      query.state.data === undefined
        ? "first"
        : more
          ? "more"
          : query.state.isInvalidated
            ? "invalidated"
            : at - (mountedAt.get(query.queryHash) ?? -Infinity) < SAME_MOMENT_MS
              ? "mount"
              : null;
    // A return or the network's: TanStack starts the read while it tells its listeners, before this one hears it, so
    // the rest is decided once that has finished.
    queueMicrotask(() => {
      const cause: ReadCause =
        seen ??
        (at - focusedAt < SAME_MOMENT_MS
          ? "focus"
          : at - onlineAt < SAME_MOMENT_MS
            ? "reconnect"
            : asksAgain
              ? "interval"
              : "refetch");
      push({ ...entry, cause });
    });
  });
  window.__dropReadLog = Object.assign(() => entries.slice(), {
    text: () => entries.map(line).join("\n"),
  });
}
