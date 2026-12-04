// F62: the live client's opt-in log for staging (drop-backend's B30a): why each socket closed, the tickets taken, slow
// pongs and the page's visibility and network. In memory only, never sent anywhere; off unless `?livelog=1`. This part
// is in the first load (the switch and the buffer); the console accessor loads as its own chunk (diagnostics-read.ts).

/** Why a socket closed: the `LIVE_TIMING` rule that replaced it, the page hidden, the server's close, or done. */
export type LiveCloseCause =
  "open-timeout" | "snapshot-wait" | "silent" | "pongs-missed" | "hidden" | "server-close" | "done";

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
  /** A ticket's outcome: its HTTP status, or the problem's code when no answer came (`NETWORK`). */
  | { at: number; kind: "ticket"; status: number | string }
  | { at: number; kind: "pong"; rttMs: number }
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

/**
 * The log: the last `limit` entries in memory, kept from the first one; the console accessor loads as its own chunk
 * once the log is made, reading this same buffer.
 */
export function createLiveLog(limit = 500) {
  const entries: LiveLogEntry[] = [];
  void import("./diagnostics-read").then((read) => read.expose(entries));
  return {
    entries,
    push(entry: LiveLogEntry) {
      if (entries.push(entry) > limit) entries.shift();
    },
  };
}
