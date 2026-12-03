"use client";

import { useCallback, useState } from "react";

/** What the lifetime looks at: any query's state (generic, so it fits every read's `staleTime`). */
type Answered = { state: { dataUpdatedAt: number } };

/**
 * A `staleTime` for a reader that must quote an answer read since its page opened (F57): whatever the cache held
 * before counts as stale, so the read goes out when the page mounts or when its `enabled` turns on later (TanStack's
 * `refetchOnMount: "always"` covers the first only); once an answer has come since, the read's own lifetime applies
 * (a return within it reads nothing). For the waiting room's money (M1) and Help's receipts (F55).
 */
export function useStaleUntilReadHere(lifetimeMs: number) {
  const [openedAt] = useState(() => Date.now());
  // `<=`: an answer can't come back in the same millisecond the page opened; a test's cache set then is the old one.
  return useCallback(
    <Q extends Answered>(query: Q) => (query.state.dataUpdatedAt <= openedAt ? 0 : lifetimeMs),
    [openedAt, lifetimeMs],
  );
}

/**
 * A `refetchOnMount` that reads on mount only without an answer or past the read's lifetime, not because something
 * marked it stale (F57c D3): for a page whose socket holds the read's live fields (You're in, the waiting room) and that
 * reads it again itself when the socket disagrees. A join marks the drop stale for Detail, not for these.
 */
export function readOnMountPastLifetime(lifetimeMs: number, now: () => number = Date.now) {
  return <Q extends { state: { data: unknown; dataUpdatedAt: number } }>(query: Q) =>
    query.state.data === undefined || now() - query.state.dataUpdatedAt > lifetimeMs;
}
