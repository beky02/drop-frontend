"use client";

import { meBellRefetch, meQuery, walletQuery, type ApiClient } from "@drop/api";
import { useQuery } from "@tanstack/react-query";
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
  const wallet = useQuery({ ...walletQuery(api), enabled: signedIn });
  // The unread count is the server's (B22): the bell reads `/me` again on each return to the app and every 60 s
  // (`meBellRefetch`, F32a), and after an inbox read call (which invalidates it). The rest of `/me` changes through the
  // app's own writes too, which invalidate it (as Home's useMe).
  const me = useQuery({
    ...meQuery(api),
    ...meBellRefetch,
    enabled: signedIn,
    staleTime: Infinity,
  });
  const unread = me.data?.unreadNotifications;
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
