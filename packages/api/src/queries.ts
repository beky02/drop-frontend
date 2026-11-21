// Query keys and options shared by the features that read the same data (F02b: `/me` for the locale; F04 Home reads
// drops and the wallet, F04b/F07/F10 too). Keys hold every input; after a write, invalidate the key, never patch the
// cache.
import { queryOptions } from "@tanstack/react-query";
import type { ApiClient } from "./client";
import { unwrap } from "./problem";
import type { paths } from "./schema";

/** A Home tab: `GET /drops?status=` (contract 0.3.0: live = LIVE, PAUSED; upcoming = SCHEDULED, POSTPONED; results). */
export type DropsTab = NonNullable<paths["/drops"]["get"]["parameters"]["query"]>["status"];

export const queryKeys = {
  me: ["me"] as const,
  wallet: ["wallet"] as const,
  /** Every tab, with or without a session: what a join invalidates. */
  allDrops: ["drops"] as const,
  /**
   * One tab. `signedIn` is part of the key because a bearer token changes the answer (every item then carries
   * `isRegistered`): an anonymous answer is never served to a signed-in user.
   */
  drops: (tab: DropsTab, signedIn: boolean) => ["drops", tab, signedIn] as const,
};

/** `GET /me`: profile, limits, today's spend, preferences (the locale), break status. */
export function meQuery(api: ApiClient) {
  return queryOptions({ queryKey: queryKeys.me, queryFn: () => unwrap(api.GET("/me")) });
}

/** `GET /wallet`: balance, free tokens, today's spend (Home's chips, F10's wallet). */
export function walletQuery(api: ApiClient) {
  return queryOptions({ queryKey: queryKeys.wallet, queryFn: () => unwrap(api.GET("/wallet")) });
}

/** How long a tab's list counts as fresh: a quick app switch or Back doesn't refetch three tabs on 3G (perf P1). */
export const DROPS_STALE_MS = 30_000;

/**
 * The first page (20) of one Home tab. `signedIn` must say whether `api` sends a bearer token now: pass the session's
 * state, and enable the query only once the session has settled. Fresh for {@link DROPS_STALE_MS}; after that a
 * focus or a remount refetches it (a "Live" badge is corrected then). A join invalidates it at once.
 */
export function dropsQuery(api: ApiClient, tab: DropsTab, signedIn: boolean) {
  return queryOptions({
    queryKey: queryKeys.drops(tab, signedIn),
    staleTime: DROPS_STALE_MS,
    queryFn: () => unwrap(api.GET("/drops", { params: { query: { status: tab } } })),
  });
}
