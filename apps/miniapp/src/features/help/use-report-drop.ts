"use client";

// The drop a report is about (I5, F34c; D5): `?code=` → the drop (`GET /drops/by-code/{code}`, public) → the user's
// own state in it (`GET /drops/{dropId}/me`, signed in) → the bid receipts' ids (`MyDropState.bids`, 0.13.31: the last
// 10, a FREE_TOKEN one too; none for a cancelled drop or before a bid, or from an API before 0.13.31: then the drop goes
// alone, F10d's fallback; F51). An unknown or unreadable code is a report without a drop; a
// read that failed (no answer, a 5xx, after the client's retries) is `failed`, never quietly a report without it
// (quality review Q2). The receipts are the ones read after Help opened, never a cached `/me` from before the last bid
// (the room's, while it is read again): until then the report waits (F55, F51 L3).
import {
  DROP_ME_STALE_MS,
  dropByCodeQuery,
  dropMeQuery,
  normalizeDropCode,
  type ApiClient,
} from "@drop/api";
import { useQuery } from "@tanstack/react-query";
import { useStaleUntilReadHere } from "../../lib/use-read-here";

export type ReportDrop = {
  id: string;
  code: string;
  product: string;
  startAt: string;
  /** The user's bid receipts in the drop (at most 10, the contract's limit); `null` when there are none. */
  bidIds: string[] | null;
};

export function useReportDrop(api: ApiClient, rawCode: string | null, signedIn: boolean) {
  const code = rawCode ? normalizeDropCode(rawCode) : null;
  const staleUntilReadHere = useStaleUntilReadHere(DROP_ME_STALE_MS);
  const drop = useQuery({ ...dropByCodeQuery(api, code ?? ""), enabled: code !== null });
  const found = drop.data ?? null;
  const mine = useQuery({
    ...dropMeQuery(api, found?.id ?? ""),
    enabled: signedIn && found !== null,
    // A read made since Help opened, whatever the cache holds (F55): the report quotes it, never a cached one (F57).
    staleTime: staleUntilReadHere,
  });
  // The user's state read since Help opened: an answer, or a failure (TanStack counts a failure as fetched too, and a
  // failure shows as `failed`), never a cached `/me` alone.
  const readHere = mine.isError || (mine.isSuccess && mine.isFetchedAfterMount);
  const pending = code !== null && (drop.isPending || (signedIn && found !== null && !readHere));
  const failed = drop.isError || (signedIn && found !== null && mine.isError);
  const retry = () => {
    if (drop.isError) void drop.refetch();
    if (mine.isError) void mine.refetch();
  };
  const retrying = drop.isFetching || mine.isFetching;
  if (pending || failed || !found) return { pending, failed, retry, retrying, drop: null };
  const receipts = mine.data?.bids;
  const report: ReportDrop = {
    id: found.id,
    code: found.code,
    product: found.product.name,
    startAt: found.startAt,
    bidIds: receipts && receipts.length > 0 ? receipts.slice(-10).map((bid) => bid.bidId) : null,
  };
  return { pending: false, failed: false, retry, retrying, drop: report };
}
