"use client";

// The drop a report is about (I5, F34c; D5): `?code=` → the drop (`GET /drops/by-code/{code}`, public) → the user's
// own state in it (`GET /drops/{dropId}/me`, signed in) → the bid receipts' ids once the server sends them (B23b:
// `MyDropState.bids`, not served yet, so absent today). An unknown or unreadable code is a report without a drop; a
// read that failed (no answer, a 5xx, after the client's retries) is `failed`, never quietly a report without it
// (quality review Q2).
import { dropByCodeQuery, dropMeQuery, normalizeDropCode, type ApiClient } from "@drop/api";
import { useQuery } from "@tanstack/react-query";

export type ReportDrop = {
  id: string;
  code: string;
  product: string;
  startAt: string;
  /** The drop's own entry fee and most it can cost (santim, as sent): I5's first answer quotes them (F25b). */
  entryFeeSantim: number;
  maxSpendSantim: number;
  /** The user's bid receipts in the drop (at most 10, the contract's limit); `null` while the server sends none. */
  bidIds: string[] | null;
};

export function useReportDrop(api: ApiClient, rawCode: string | null, signedIn: boolean) {
  const code = rawCode ? normalizeDropCode(rawCode) : null;
  const drop = useQuery({ ...dropByCodeQuery(api, code ?? ""), enabled: code !== null });
  const found = drop.data ?? null;
  const mine = useQuery({
    ...dropMeQuery(api, found?.id ?? ""),
    enabled: signedIn && found !== null,
  });
  const pending =
    code !== null && (drop.isPending || (signedIn && found !== null && mine.isPending));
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
    entryFeeSantim: found.entryFeeSantim,
    maxSpendSantim: found.maxSpendSantim,
    bidIds: receipts && receipts.length > 0 ? receipts.slice(-10).map((bid) => bid.bidId) : null,
  };
  return { pending: false, failed: false, retry, retrying, drop: report };
}
