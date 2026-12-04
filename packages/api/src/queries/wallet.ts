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
 * The wallet's lifetime outside drops (F57b, the owner's stance: 5 min). The user's own joins, bids and top-ups invalidate
 * it with their answers; inside a drop the socket's `you` carries the balance, and a followed drop's cancel or postpone
 * reads it. Money the app isn't watching (a refund for a drop it doesn't follow, a demo credit) comes with a notice:
 * the bell's count changing reads it again (`useShellAccount`, review M1). Since F64 the bell has no interval (contract
 * B31): such a credit shows when the user comes back to the app, after their own action, or when a screen that reads by
 * this lifetime mounts past it (the wallet page; F72, F12h MN1). The header, Home and Me read it on mount only without
 * an answer or once marked (F75b). It errs low (only credits arrive this way), and the money also comes by SMS.
 */
export const WALLET_STALE_MS = 5 * 60_000;

/** The ledger's lifetime (F57b: 5 min): it moves with the wallet, whose invalidations reach it (its key is under it). */
export const LEDGER_STALE_MS = 5 * 60_000;

/** A wallet read on its way, or answered this recently and not marked since, is this moment's answer (F75b). */
export const WALLET_ANSWERED_NOW_MS = 2_500;

/**
 * Whether the wallet's cache already holds this moment's answer: a read on its way, or one answered within
 * `WALLET_ANSWERED_NOW_MS` and not marked stale since (F57's throttle rule, `answersNow` in the live store; the same
 * window). A second read now would bring the same balance: the bell's moved count reads the wallet only without one
 * (F75b, staging's pair 0.3 s apart).
 */
export function walletAnsweredNow(
  state: { fetchStatus: string; isInvalidated: boolean; dataUpdatedAt: number } | undefined,
  nowMs: number,
): boolean {
  if (!state) return false;
  if (state.fetchStatus === "fetching") return true;
  return (
    !state.isInvalidated &&
    state.dataUpdatedAt > 0 &&
    nowMs - state.dataUpdatedAt < WALLET_ANSWERED_NOW_MS
  );
}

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
