// F62: the live client's opt-in log for staging (drop-backend's B30a): why each socket closed, the tickets taken, slow
// pongs and the page's visibility and network. In memory only, never sent anywhere; off unless `?livelog=1`. This part
// is in the first load (the switch and the buffer); the console accessor and F76's lag meter load as their own chunk
// (diagnostics-read.ts).

/**
 * Why a socket closed: the `LIVE_TIMING` rule that replaced it (`return`: nothing within 5 s of a return, F76), the page
 * hidden, the server's close, or done.
 */
export type LiveCloseCause =
  | "open-timeout"
  | "snapshot-wait"
  | "silent"
  | "pongs-missed"
  | "return"
  | "hidden"
  | "server-close"
  | "done";

/**
 * One entry, `at` in ms since the epoch. Never a ticket, its socket URL, a token, a phone number, a handle or a balance
 * (F62 scope 2).
 */
export type LiveLogEntry =
  | { at: number; kind: "open" }
  | {
      at: number;
      kind: "close";
      cause: LiveCloseCause;
      code: number;
      reason: string;
      /** Since it opened; null if it never did. */
      livedMs: number | null;
    }
  /**
   * A ticket's outcome: its HTTP status; the problem's code when no answer came (`NETWORK`); `TIMEOUT` when the client
   * stopped waiting (`ticketTimeoutMs`), `ABORTED` when it let the request go (a hide, the last follower gone).
   */
  | { at: number; kind: "ticket"; status: number | string }
  /**
   * A pong over 1 s, its round trip on the monotonic clock (F76), and the tab's own lag then: the worst timer drift the
   * meter saw over the round trip (absent until the meter's chunk has loaded). A slow pong with no lag was slow on the path.
   */
  | { at: number; kind: "pong"; rttMs: number; lagMs?: number }
  /**
   * F76: a drop went stale with the page in view (3 s without a frame, or a return with its room parked), and back:
   * `staleMs` on the monotonic clock (added by the log's chunk).
   */
  | { at: number; kind: "stale"; dropId: string }
  | { at: number; kind: "stale-end"; dropId: string; staleMs?: number }
  | { at: number; kind: "visible" | "hidden" | "online" | "offline" };

/** The console accessor (diagnostics-read.ts): a copy of the entries, and `.text()` as copyable lines. */
export type LiveLogReader = (() => LiveLogEntry[]) & { text(): string };

declare global {
  interface Window {
    __dropSocketLog?: LiveLogReader;
  }
}

/** Remembered for the visit (this tab), so the log stays on after the page that had `?livelog=1`. */
const KEY = "drop.livelog";

/** On for this visit: `?livelog=1` on any page (remembered), or the key set from the dev tools. Off on any failure. */
export function liveLogOn(): boolean {
  try {
    if (new URLSearchParams(location.search).get("livelog") === "1") {
      sessionStorage.setItem(KEY, "1");
    }
    return sessionStorage.getItem(KEY) === "1";
  } catch {
    return false; // prerendering (no window), or storage refused
  }
}

/** The page's log, once made. */
let shared: { entries: LiveLogEntry[]; push(entry: LiveLogEntry): void } | undefined;
/** Its size: the latest `createLiveLog(limit)`'s (F12i Q9). */
let kept = 500;
/**
 * F76: what the log's own chunk adds to an entry (the tab's lag beside a slow pong, a stale stretch's length). Until the
 * chunk has loaded, entries are kept as they come.
 */
let enrich: ((entry: LiveLogEntry) => LiveLogEntry) | undefined;

/**
 * The page's log: the last `limit` entries in memory, kept from the first one. One per page: a second store (React's
 * StrictMode makes it twice in development) gets the same one, so the accessor reads what the client writes (review
 * Q1), and each call's `limit` holds from then (F12i Q9). The console accessor and F76's measures load as their own
 * chunk once, reading this buffer.
 */
export function createLiveLog(limit = 500) {
  kept = limit;
  if (shared) {
    shared.entries.splice(0, shared.entries.length - limit);
    return shared;
  }
  const entries: LiveLogEntry[] = [];
  void import("./diagnostics-read").then((read) => {
    read.expose(entries);
    enrich = read.measures();
  });
  return (shared = {
    entries,
    push(entry: LiveLogEntry) {
      if (entries.push(enrich ? enrich(entry) : entry) > kept)
        entries.splice(0, entries.length - kept);
    },
  });
}
