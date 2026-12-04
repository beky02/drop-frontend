// The `bids` area's reads (`/drops/{dropId}/bids`, F22a's path rule): the public bid log.
import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import { asSpectator, type ApiClient } from "../client";
import { unwrap } from "../problem";
import { FINAL_GC_MS } from "./drops";
import type { QueryPart } from "./keys";

const keys = {
  /**
   * G5's bid log (F31a), newest first by pages: while the drop runs it is read with the session (its players only,
   * 0.13.17), so the third part says whose answer it is — `false`: read without a token (a finished drop is public).
   */
  bidPages: (id: string, signedIn: boolean) => ["bidPages", id, signedIn] as const,
  /** One drop's log, with or without a session: what the user's own bid marks stale (F57). */
  bidPagesAll: (id: string) => ["bidPages", id] as const,
  /**
   * The newest few bids (`order=desc`), for the result's "How it was won" (F29a): public too. Its own root, so nothing
   * aimed at the paged log reaches this plain answer (review Q6).
   */
  latestBids: (id: string, limit: number) => ["latestBids", id, false, limit] as const,
};

/** The bid log's lifetime (F57). */
export const BID_LOG_STALE_MS = 10_000;

/** `bids`'s part of `queryKeys` (keys.ts composes it; features read `queryKeys`): the signed-out answers are nobody's. */
export const bidsPart = { keys, spectatorRoots: ["bidPages", "latestBids"] } satisfies QueryPart;

/** Rows per page of G5's bid log (F31: 50; the contract allows up to 500). */
export const BID_LOG_PAGE = 50;

/**
 * G5's bid log (`GET /drops/{dropId}/bids`, F31a): newest first (`order=desc`), {@link BID_LOG_PAGE} a page; the next
 * page is the bids before the oldest shown (`beforeSeq`, exclusive). A page shorter than the limit ends the log. Signed
 * in it sends the token (a running drop's log is its players'); signed out it reads without one. `final`: the drop has
 * ended (F75 R8).
 */
export function bidPagesQuery(api: ApiClient, id: string, signedIn: boolean, final = false) {
  return infiniteQueryOptions({
    queryKey: keys.bidPages(id, signedIn),
    // The shared 10 s (F57): other players' bids grow a running drop's log; the user's own bid marks it stale. An ended
    // drop's log never changes: read once, kept (F75 R8).
    staleTime: final ? Infinity : BID_LOG_STALE_MS,
    ...(final ? { gcTime: FINAL_GC_MS } : {}),
    initialPageParam: undefined as number | undefined,
    queryFn: ({ pageParam, signal }) =>
      unwrap(
        api.GET("/drops/{dropId}/bids", {
          params: {
            path: { dropId: id },
            query: {
              order: "desc",
              limit: BID_LOG_PAGE,
              ...(pageParam === undefined ? {} : { beforeSeq: pageParam }),
            },
          },
          ...(signedIn ? {} : { middleware: [asSpectator] }),
          signal,
        }),
      ),
    getNextPageParam: (last) =>
      last.items.length === BID_LOG_PAGE ? last.items.at(-1)?.seq : undefined,
  });
}

/**
 * G4's "How it was won" (F29a): the drop's last `limit` accepted bids, newest first (`order=desc`, built since
 * 0.13.9). Public: never sends a token. An ended drop's log doesn't change, so it is read once.
 */
export function latestBidsQuery(api: ApiClient, id: string, limit = 3) {
  return queryOptions({
    queryKey: keys.latestBids(id, limit),
    staleTime: Infinity,
    // Kept (F75 R8): an ended drop's last bids never change.
    gcTime: FINAL_GC_MS,
    queryFn: ({ signal }) =>
      unwrap(
        api.GET("/drops/{dropId}/bids", {
          params: { path: { dropId: id }, query: { order: "desc", limit } },
          middleware: [asSpectator],
          signal,
        }),
      ),
  });
}
