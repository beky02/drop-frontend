// The `bids` area's reads (`/drops/{dropId}/bids`, F22a's path rule): the public bid log.
import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import { asSpectator, type ApiClient } from "../client";
import { unwrap } from "../problem";
import type { QueryPart } from "./keys";

const keys = {
  /** `GET /drops/{dropId}/bids`, the public bid log (F4, F10b): read without a token, so `false` like a spectator's. */
  bidLog: (id: string) => ["bidLog", id, false] as const,
  /**
   * The newest few bids (`order=desc`), for the result's "How it was won" (F29a): public too. Its own root, so nothing
   * aimed at the infinite log's `bidLog` prefix reaches this plain answer (review Q6).
   */
  latestBids: (id: string, limit: number) => ["latestBids", id, false, limit] as const,
};

/** `bids`'s part of `queryKeys` (keys.ts composes it; features read `queryKeys`). The log is public. */
export const bidsPart = { keys, spectatorRoots: ["bidLog", "latestBids"] } satisfies QueryPart;

/** Rows per page of the public bid log (the contract's default; at most 500). */
export const BID_LOG_PAGE = 100;

/**
 * F4's bid log (`GET /drops/{dropId}/bids`, F10b): the drop's accepted bids in `seq` order, {@link BID_LOG_PAGE} a
 * page. `afterSeq` is exclusive, so the next page starts after the last row's `seq`; a page shorter than the limit
 * means the log ends there for now (a LIVE drop gets more). Public: never sends a token, so it holds nobody's data.
 */
export function bidLogQuery(api: ApiClient, id: string) {
  return infiniteQueryOptions({
    queryKey: keys.bidLog(id),
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) =>
      unwrap(
        api.GET("/drops/{dropId}/bids", {
          params: { path: { dropId: id }, query: { afterSeq: pageParam, limit: BID_LOG_PAGE } },
          middleware: [asSpectator],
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
