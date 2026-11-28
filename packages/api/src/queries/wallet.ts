// The `wallet` area's reads (`/wallet…`, F22a's path rule).
import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import type { ApiClient } from "../client";
import { unwrap } from "../problem";
import type { QueryPart } from "./keys";

/** H2's chips (`LedgerEntry.group`); OTHER shows under All only. */
export type LedgerGroup = "TOPUP" | "ENTRY" | "BID" | "REFUND";

const keys = {
  wallet: ["wallet"] as const,
  /** `GET /wallet/ledger?group=&q=`: one view's pages (F34a); every view under `["ledger"]`. */
  ledger: (group: LedgerGroup | null, q: string | null) => ["ledger", group, q] as const,
  ledgerRoot: ["ledger"] as const,
};

/** `wallet`'s part of `queryKeys` (keys.ts composes it; features read `queryKeys`). */
export const walletPart = { keys, spectatorRoots: [] } satisfies QueryPart;

/** `GET /wallet`: balance and today's spend (Home's balance chip, F10's wallet). */
export function walletQuery(api: ApiClient) {
  return queryOptions({
    queryKey: keys.wallet,
    queryFn: ({ signal }) => unwrap(api.GET("/wallet", { signal })),
  });
}

/** The contract's `q`: 1–32 letters, digits and `-` (anything else is 422: send only these, else show no results). */
export const LEDGER_Q = /^[A-Za-z0-9-]{1,32}$/;

/**
 * H1's Recent and H2's pages (`GET /wallet/ledger`, B24; F34a): newest first, 50 a page, the next one from `nextCursor`
 * with the same filters, until it is null. `group` keeps one group; `q` a reference prefix or a whole drop code (the
 * caller sends only text `LEDGER_Q` takes).
 */
export function ledgerPagesQuery(
  api: ApiClient,
  { group = null, q = null }: { group?: LedgerGroup | null; q?: string | null } = {},
) {
  return infiniteQueryOptions({
    queryKey: keys.ledger(group, q),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) =>
      unwrap(
        api.GET("/wallet/ledger", {
          params: {
            query: {
              ...(group ? { group } : {}),
              ...(q ? { q } : {}),
              ...(pageParam === null ? {} : { cursor: pageParam }),
            },
          },
          signal,
        }),
      ),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}
