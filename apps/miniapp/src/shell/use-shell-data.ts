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
import {
  focusManager,
  notifyManager,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { isBalanceLow, useCheapestOpenFee } from "../features/drops/cheapest-fee";
import { api as appApi, session as appSession } from "../lib/api";
import type { Session } from "../lib/session";
import { useSettledSession } from "../lib/use-settled-session";
import { useDevicePrefs } from "../state/device-prefs";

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
  // R6): one the inbox's answer brings (`walletForMoneyNotices`, lib/query-client.ts), never because the count moved (on
  // staging the header's own wallet read and the count's landed 1 ms apart, and the wallet was read twice).
  const queryClient = useQueryClient();
  const seenUnread = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (typeof unread !== "number") return;
    if (seenUnread.current !== undefined && seenUnread.current !== unread) {
      void queryClient.invalidateQueries({ queryKey: queryKeys.notificationsRoot });
    }
    seenUnread.current = unread;
  }, [unread, queryClient]);
  useBellOnReturn(queryClient, signedIn);
  return {
    signedIn,
    /**
     * `undefined` while it loads or when the read failed: the chip shows "ETB •••" (never a made-up amount) and still
     * leads to the wallet, whose screen shows the error and its retry (G3).
     */
    balanceSantim: wallet.data?.balanceSantim,
    unread: typeof unread === "number" ? unread : undefined,
    /** The user's own nickname (`Me.handle`), for the desktop bar; `undefined` until `/me` answers. */
    handle: signedIn ? me.data?.handle : undefined,
  };
}

/**
 * The account as every header draws it (F94 plan D20, backlog F92 Q6): the phone's AppHeader, the Drops tab's own header
 * and the desktop top bar read this one source, so their bell, wallet and low-balance rule can't drift.
 * - `balanceSantim`: `undefined` while it loads or when its read failed (the chip masks it, never a made-up amount);
 * - `hidden`: the device's "hide balance" preference;
 * - `low`: amber, when the balance can't cover the cheapest open drop the app has loaded (the owner, 27 Nov 2026); never
 *   while the balance is hidden (amber would hint at it) or signed out.
 */
export function useAccountChrome(deps: ShellDeps = {}) {
  const { signedIn, balanceSantim, unread, handle } = useShellAccount(deps);
  const cheapest = useCheapestOpenFee(deps);
  const hidden = useDevicePrefs((state) => state.hideBalance);
  return {
    signedIn,
    balanceSantim,
    unread,
    handle,
    hidden,
    low: signedIn && !hidden && isBalanceLow(balanceSantim, cheapest),
  };
}

/** What the live dot reads of a cached list: its rows' status, as the contract types it. */
type LiveList = { items?: readonly { status: Schemas["DropStatus"] }[] };

/**
 * Whether a live list (`GET /drops?status=live`, as cached) has a drop live now: LIVE or PAUSED, the live tab's two
 * statuses. A row the live store marked ended (F75 writes an event's status into the cached rows) doesn't count.
 */
function hasLiveDrop(list: LiveList | undefined): boolean {
  return list?.items?.some(({ status }) => status === "LIVE" || status === "PAUSED") ?? false;
}

/**
 * The BottomNav's live dot (F88): whether the live list the app already holds says a drop is live. Read from the
 * query cache, never fetched (no read, poll or socket for a dot: the owner's rules on API calls), and with no observer
 * of its own, so it never gives the list another client's read (F83). No list cached (not read yet on this visit, or
 * past its lifetime): `false`. Subscribed in batches, so a cache event during another component's render updates it
 * after that render.
 */
export function useLiveDropKnown(): boolean {
  const client = useQueryClient();
  const subscribe = useCallback(
    (onChange: () => void) => client.getQueryCache().subscribe(notifyManager.batchCalls(onChange)),
    [client],
  );
  return useSyncExternalStore(
    subscribe,
    () => hasLiveDrop(client.getQueryData<LiveList>(queryKeys.drops("live"))),
    () => false,
  );
}

/**
 * The bell on a return to the app (the return rule: 30 s away), while signed in: `/me` read again once its copy is 10 s
 * old, after a random wait under `BELL_RETURN_SPREAD_MS` (F75b, the review's "the bell on return, jittered": a "drop
 * starting" SMS brings every player back in the same minute). Skipped if the page is hidden again when the wait ends
 * (the next return reads it), and if the header has gone meanwhile (a page without the bell).
 */
function useBellOnReturn(queryClient: QueryClient, signedIn: boolean) {
  useEffect(() => {
    if (!signedIn) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const stop = focusManager.subscribe((focused) => {
      clearTimeout(timer);
      if (!focused) return;
      timer = setTimeout(() => {
        if (document.visibilityState === "hidden") return;
        void queryClient.refetchQueries(
          { queryKey: queryKeys.me, exact: true, type: "active", stale: true },
          { cancelRefetch: false },
        );
      }, Math.random() * BELL_RETURN_SPREAD_MS);
    });
    return () => {
      clearTimeout(timer);
      stop();
    };
  }, [queryClient, signedIn]);
}
