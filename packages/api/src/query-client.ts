// The mini-app's QueryClient defaults (apps/miniapp/app/providers.tsx).
import type { QueryClientConfig } from "@tanstack/react-query";
import { shouldRetryQuery } from "./retry";

/**
 * A read without a lifetime of its own counts as fresh this long (F57): a return to the app, a remount or a reconnect
 * within it reads nothing. Every read names its own lifetime in its options (F57's refresh policy); this is the floor.
 */
export const DEFAULT_STALE_MS = 10_000;

/**
 * A `refetchOnMount` for a read that a mount reads only without an answer yet, or once something marked it stale (a
 * write, the server's word), never because its lifetime ran out on a navigation (F75b, 10,000 players: a mount is a
 * navigation, often the same second for every player). A return to the app still reads what is past its lifetime (the
 * return rule), and the app's writes invalidate what they change. For the wallet's and My drops' readers around the drop
 * (the header, Home, Drops, Me) that don't quote money read since their page opened. (`/me` and `/config` need none:
 * their lifetime is the session's, `staleTime: Infinity`.)
 */
export const readOnMountWhenMarked = (query: {
  state: { data: unknown; isInvalidated: boolean };
}): boolean => query.state.data === undefined || query.state.isInvalidated;

/**
 * - Queries count as fresh for `DEFAULT_STALE_MS` unless their options say otherwise (F57): TanStack's focus, mount
 *   and reconnect refetches stay on and read only a stale query. The app's own writes invalidate what they change.
 * - Queries retry only a network failure or a 5xx (shouldRetryQuery); a coded answer is final.
 * - `networkMode: "always"`: TanStack's default ("online") pauses queries and mutations while the browser
 *   says it is offline, so a screen would sit on its skeleton instead of G3, and a locked bid or join would
 *   fire on its own when the signal returns. Here fetch fails fast into NETWORK and the policies decide.
 *   This doesn't stop every late send: a retry still pauses while the page is hidden, whatever the network mode, and
 *   resumes when it shows (the mini-app's return rule resumes it on any return, F57b). So an action that retries must
 *   check at send time that it still may (the mini-app's
 *   `actingAs`, F04c).
 * - Mutations never retry by default; a chargeable action opts in with shouldRetryMutation.
 */
export function queryClientConfig(): QueryClientConfig {
  return {
    defaultOptions: {
      queries: { retry: shouldRetryQuery, networkMode: "always", staleTime: DEFAULT_STALE_MS },
      mutations: { networkMode: "always" },
    },
  };
}
