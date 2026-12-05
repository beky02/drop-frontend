// The `wallet` area's reads (`/wallet…`, F22a's path rule).
import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import type { ApiClient } from "../client";
import { unwrap } from "../problem";
import type { QueryPart } from "./keys";

/** H2's chips (`LedgerEntry.group`); OTHER shows under All only. */
export type LedgerGroup = "TOPUP" | "ENTRY" | "BID" | "REFUND";

const keys = {
  /** `GET /wallet`, and the root of the ledger's keys: invalidating it after a money write marks both (F57). */
  wallet: ["wallet"] as const,
  /** `GET /wallet/ledger?group=&q=`: one view's pages (F34a); every view under `["wallet", "ledger"]`. */
  ledger: (group: LedgerGroup | null, q: string | null) => ["wallet", "ledger", group, q] as const,
  ledgerRoot: ["wallet", "ledger"] as const,
};

/**
 * The wallet's lifetime outside drops (F57b: 5 min). The user's own joins, bids and top-ups write or mark it with their
 * answers; inside a drop the socket's `you` carries the balance, and a followed drop's cancel reads it. Money the app
 * isn't watching (a refund for a drop it doesn't follow, a demo credit) comes with a notice: an unread money notice in an
 * inbox answer reads it again (lib/query-client.ts, F75b; the bell's count alone doesn't). Since F64 the bell has no
 * interval (contract B31): such money shows once the inbox is read, after the user's own action, on a return to the app
 * past this lifetime, or when the wallet page opens. The header, Home and Me read it on mount only without an answer or
 * once marked (F75b). (F74, F12i money N3: no claim that it errs low or that the money comes by SMS.)
 */
export const WALLET_STALE_MS = 5 * 60_000;

/** The ledger's lifetime (F57b: 5 min): it moves with the wallet, whose invalidations reach it (its key is under it). */
export const LEDGER_STALE_MS = 5 * 60_000;

/** `wallet`'s part of `queryKeys` (keys.ts composes it; features read `queryKeys`). */
export const walletPart = { keys, spectatorRoots: [] } satisfies QueryPart;

/** `GET /wallet`: balance and today's spend (Home's balance chip, F10's wallet). */
export function walletQuery(api: ApiClient) {
  return queryOptions({
    queryKey: keys.wallet,
    staleTime: WALLET_STALE_MS,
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
    staleTime: LEDGER_STALE_MS,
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
