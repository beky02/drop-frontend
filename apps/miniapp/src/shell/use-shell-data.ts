"use client";

import {
  meBellRefetch,
  meQuery,
  queryKeys,
  readOnMountWhenMarked,
  walletAnsweredNow,
  walletQuery,
  type ApiClient,
} from "@drop/api";
import { useQuery, useQueryClient } from "@tanstack/react-query";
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
  // or marked stale (its next opening reads it). So is the wallet (5 min): a refund for a drop the app doesn't follow
  // and a demo credit each come with a notice (DROP_CANCELLED, DROP_POSTPONED, DEMO_CREDIT; review M1); unless a wallet
  // read is on its way or has just answered: that is this moment's balance (F75b: on staging the header's own read and
  // the count's landed 1 ms apart, and the wallet was read twice).
  const queryClient = useQueryClient();
  const seenUnread = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (typeof unread !== "number") return;
    if (seenUnread.current !== undefined && seenUnread.current !== unread) {
      void queryClient.invalidateQueries({ queryKey: queryKeys.notificationsRoot });
      if (!walletAnsweredNow(queryClient.getQueryState(queryKeys.wallet), Date.now())) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.wallet });
      }
    }
    seenUnread.current = unread;
  }, [unread, queryClient]);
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
