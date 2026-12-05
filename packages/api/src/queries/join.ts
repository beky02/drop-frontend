// The `join` area's reads (`/drops/{dropId}/registrations`, `/drops/{dropId}/me`, F22a's path rule): the user's own
// state in a drop.
import { queryOptions } from "@tanstack/react-query";
import type { ApiClient } from "../client";
import { unwrap } from "../problem";
import { FINAL_GC_MS, dropsPart } from "./drops";
import type { QueryPart } from "./keys";

const keys = {
  /**
   * `GET /drops/{dropId}/me` (signed in only): under the drop's prefix (`dropAll`), so a join of the drop refreshes it;
   * the live socket's snapshots without a `you` and a cancelled drop invalidate it too (F05b, contract request 005; a
   * postpone refunds nothing since 0.13.34).
   */
  dropMe: (id: string) => [...dropsPart.keys.dropAll(id), "me"] as const,
};

/** `join`'s part of `queryKeys` (keys.ts composes it; features read `queryKeys`). */
export const joinPart = { keys, spectatorRoots: [] } satisfies QueryPart;

/** `/drops/{dropId}/me`'s lifetime (F57, the spec's ~10 s): a join, a bid and the live store invalidate it. */
export const DROP_ME_STALE_MS = 10_000;

/**
 * `GET /drops/{dropId}/me`: the user's own state in a drop (joined, bids used, spent, next fee, leading). `final`: the
 * drop has ended, so it never changes: read once, kept (F75 R8).
 */
export function dropMeQuery(api: ApiClient, id: string, final = false) {
  return queryOptions({
    queryKey: keys.dropMe(id),
    staleTime: final ? Infinity : DROP_ME_STALE_MS,
    ...(final ? { gcTime: FINAL_GC_MS } : {}),
    queryFn: ({ signal }) =>
      unwrap(api.GET("/drops/{dropId}/me", { params: { path: { dropId: id } }, signal })),
  });
}
