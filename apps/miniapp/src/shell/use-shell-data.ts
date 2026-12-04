"use client";

import {
  BELL_RETURN_SPREAD_MS,
  meBellRefetch,
  meQuery,
  queryKeys,
  readOnMountWhenMarked,
  walletQuery,
  type ApiClient,
  type Schemas,
} from "@drop/api";
import { focusManager, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { api as appApi, session as appSession } from "../lib/api";
import type { Session } from "../lib/session";
import { useSettledSession } from "../lib/use-settled-session";

export interface ShellDeps {
  api?: ApiClient;
  session?: Session;
}

/**
 * What the AppHeader shows of the user's own account (F24b), only with a session: the balance (`GET /wallet`) and the
 * unread count (`Me.unreadNotifications`, when the API sends it: B22, mocks only). The same queries as Home's
 * (one cache entry each, no second fetch); nothing copied into a store (ADR-F11 rule 1).
 */
export function useShellAccount({ api = appApi, session = appSession }: ShellDeps = {}) {
  const { signedIn } = useSettledSession(session);
  // Read on mount only without an answer or once marked (a write, the bell below), never because its 5 min ran out on a
  // navigation (F75b); a return to the app reads it past them.
  const wallet = useQuery({
    ...walletQuery(api),
    refetchOnMount: readOnMountWhenMarked,
    enabled: signedIn,
  });
  // The unread count is the server's (B22): the bell reads `/me` again on a return to the app once its copy is 10 s old
  // (`meBellRefetch`, F32a, F57), and after the user's own actions (an inbox read call invalidates it); never on an
  // interval (0.13.35, B31; F64). The rest of `/me` changes through the app's own writes, which invalidate it.
  const me = useQuery({ ...meQuery(api), ...meBellRefetch, enabled: signedIn });
  const unread = me.data?.unreadNotifications;
  // The inbox lives 2 min (F57b); a new notice shows in the bell's count first: the inbox is read again (if it is open)
  // or marked stale (its next opening reads it). The wallet is read again only for a money notice (F75b, the review's
  // R6): one the inbox's answer brings (`useMoneyNotices`), never because the count moved (on staging the header's own
  // wallet read and the count's landed 1 ms apart, and the wallet was read twice).
  const queryClient = useQueryClient();
  const seenUnread = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (typeof unread !== "number") return;
    if (seenUnread.current !== undefined && seenUnread.current !== unread) {
      void queryClient.invalidateQueries({ queryKey: queryKeys.notificationsRoot });
    }
    seenUnread.current = unread;
  }, [unread, queryClient]);
  useMoneyNotices(queryClient, signedIn);
  useBellOnReturn(queryClient, signedIn);
  return {
    signedIn,
    /**
     * `undefined` while it loads or when the read failed: the chip shows "ETB •••" (never a made-up amount) and still
     * leads to the wallet, whose screen shows the error and its retry (G3).
     */
    balanceSantim: wallet.data?.balanceSantim,
    unread: typeof unread === "number" ? unread : undefined,
  };
}

/**
 * The notices that move money the app doesn't follow (the contract's Notification types): a cancel's refund, a
 * postponed drop's, a demo credit (review M1). TOPUP_RECEIVED comes with phase 2.
 */
const MONEY_NOTICES: ReadonlySet<string> = new Set([
  "DROP_CANCELLED",
  "DROP_POSTPONED",
  "DEMO_CREDIT",
]);

/** The notices an inbox answer holds: its pages' items. */
function noticesIn(data: unknown): Schemas["Notification"][] {
  const pages = (data as { pages?: { items?: Schemas["Notification"][] }[] } | null)?.pages ?? [];
  return pages.flatMap((page) => page.items ?? []);
}

/**
 * The wallet read again once for each unread money notice an inbox answer brings (F75b, the review's R6): the balance
 * moved by money the app wasn't watching. Each notice reads it at most once a session; a read notice never does.
 */
function useMoneyNotices(queryClient: QueryClient, signedIn: boolean) {
  const acted = useRef(new Set<string>());
  useEffect(() => {
    if (!signedIn) return;
    return queryClient.getQueryCache().subscribe((event) => {
      if (event.type !== "updated" || event.action.type !== "success") return;
      if (event.query.queryKey[0] !== queryKeys.notificationsRoot[0]) return;
      const fresh = noticesIn(event.query.state.data).filter(
        (notice) =>
          notice.readAt === null && MONEY_NOTICES.has(notice.type) && !acted.current.has(notice.id),
      );
      if (fresh.length === 0) return;
      for (const notice of fresh) acted.current.add(notice.id);
      void queryClient.invalidateQueries({ queryKey: queryKeys.wallet });
    });
  }, [queryClient, signedIn]);
}

/**
 * The bell on a return to the app (the return rule: 30 s away): `/me` read again once its copy is 10 s old, after a
 * random wait under `BELL_RETURN_SPREAD_MS` (F75b, the review's "the bell on return, jittered"): a "drop starting" SMS
 * brings every player back in the same minute. A wait still running when the page hides again is dropped.
 */
function useBellOnReturn(queryClient: QueryClient, signedIn: boolean) {
  useEffect(() => {
    if (!signedIn) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const stop = focusManager.subscribe((focused) => {
      clearTimeout(timer);
      if (!focused) return;
      timer = setTimeout(
        () =>
          void queryClient.refetchQueries({
            queryKey: queryKeys.me,
            exact: true,
            type: "active",
            stale: true,
          }),
        Math.floor(Math.random() * BELL_RETURN_SPREAD_MS),
      );
    });
    return () => {
      clearTimeout(timer);
      stop();
    };
  }, [queryClient, signedIn]);
}
