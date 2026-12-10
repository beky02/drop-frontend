"use client";

// The history as one view (F105 plan Design): the phone's Transactions page and the desktop Wallet page's panel read the
// same `GET /wallet/ledger` the same way. The chip and the search come from the URL; a Top-ups chip only while
// `flags.topup` is on (a `?group=TOPUP` link in phase 1 reads All: F34a review S5); text the contract can't take
// (letters, digits and `-` only) is never sent and reads "no results", as does a 422 on a filtered first page (F34a plan
// D5). One read per view (the query key carries the filters), 50 rows a page, "Show more" by the cursor.
import { LEDGER_Q, ledgerPagesQuery, toProblem, type ApiClient, type LedgerGroup } from "@drop/api";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { groupLedger, type LedgerDay } from "./ledger-groups";

export const GROUPS: readonly LedgerGroup[] = ["TOPUP", "ENTRY", "BID", "REFUND"];

/** A `?group=` value as the history takes it (OTHER has no chip). */
export const groupOf = (value: string | null): LedgerGroup | null =>
  GROUPS.includes(value as LedgerGroup) ? (value as LedgerGroup) : null;

/** The URL for a view on `base` (`/me/transactions/` or, on desktop, `/me/wallet/`): the chip and the search when set. */
export function viewHref(base: string, group: LedgerGroup | null, q: string) {
  const params = new URLSearchParams();
  if (group) params.set("group", group);
  if (q) params.set("q", q);
  const query = params.toString();
  return query ? `${base}?${query}` : base;
}

export type LedgerStatus = "noResults" | "loading" | "failed" | "empty" | "rows";

export function useLedger({
  api,
  signedIn,
  settled,
  asked,
  q,
  topup,
}: {
  api: ApiClient;
  signedIn: boolean;
  settled: boolean;
  /** The chip the URL asks for. */
  asked: LedgerGroup | null;
  /** The search, trimmed. */
  q: string;
  /** `flags.topup`. */
  topup: boolean;
}) {
  // No Top-ups chip in phase 1, so no Top-ups view from a link either.
  const group = asked === "TOPUP" && !topup ? null : asked;
  const sendable = q === "" || LEDGER_Q.test(q);
  const pages = useInfiniteQuery({
    ...ledgerPagesQuery(api, { group, q: q || null }),
    enabled: signedIn && sendable,
  });
  const filtered = group !== null || q !== "";
  const days: LedgerDay[] = useMemo(
    () => groupLedger(pages.data?.pages.flatMap((page) => page.items) ?? []),
    [pages.data],
  );
  // A 422 on the first page of a search or a chip finds nothing; one on "Show more" keeps the rows (its own alert).
  const refused =
    pages.isError &&
    pages.data === undefined &&
    filtered &&
    toProblem(pages.error).code === "VALIDATION";
  const status: LedgerStatus =
    !sendable || refused
      ? "noResults"
      : !settled || (signedIn && pages.isPending)
        ? "loading"
        : pages.isError && pages.data === undefined
          ? "failed"
          : days.length === 0
            ? filtered
              ? "noResults"
              : "empty"
            : "rows";
  const offline = status === "failed" && toProblem(pages.error).code === "NETWORK";
  return { pages, group, filtered, days, status, offline };
}
