"use client";

import {
  dropsQuery,
  idempotencyHeader,
  meQuery,
  newIdempotencyKey,
  queryKeys,
  rateLimitDelayMs,
  shouldRetryRateLimited,
  unwrap,
  walletQuery,
  type ApiClient,
  type DropsTab,
  type IdempotencyKey,
} from "@drop/api";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { api as appApi, session as appSession } from "../../lib/api";
import type { Session } from "../../lib/session";
import { useSession } from "../../lib/session-gate";

export interface HomeDeps {
  api?: ApiClient;
  session?: Session;
}

/**
 * Where the session stands for Home's reads: `settled` once it is signed in or there is none (a browser outside
 * telebirr); `signedIn` only with a token. Nothing is fetched before it settles, so an anonymous answer (no
 * `isRegistered`) is never fetched for a user who is about to be signed in.
 */
export function useHomeSession(session: Session = appSession) {
  const { status } = useSession(session);
  return {
    settled: status === "signed-in" || status === "anonymous",
    signedIn: status === "signed-in",
  };
}

/** One tab's first page (`GET /drops?status=`), once the session has settled. */
export function useDrops(tab: DropsTab, { api = appApi, session = appSession }: HomeDeps = {}) {
  const { settled, signedIn } = useHomeSession(session);
  return useQuery({ ...dropsQuery(api, tab, signedIn), enabled: settled });
}

/** The balance and free bids for the header chips: only with a session (`GET /wallet` needs one). */
export function useWallet({ api = appApi, session = appSession }: HomeDeps = {}) {
  const { signedIn } = useHomeSession(session);
  return useQuery({ ...walletQuery(api), enabled: signedIn });
}

/** `/me` (shared with LocaleSync): whether drop alerts are already on. */
export function useMe({ api = appApi, session = appSession }: HomeDeps = {}) {
  const { signedIn } = useHomeSession(session);
  // `/me` changes only through the app's own writes, which invalidate it: an empty tab's remount never refetches it.
  return useQuery({ ...meQuery(api), enabled: signedIn, staleTime: Infinity });
}

/**
 * G2's "Turn on drop alerts": `PATCH /me/preferences {newDropAlerts: true}`. Each tap is one action with a new
 * Idempotency-Key (the change is the same however often it lands, and nothing is charged). A 429 `RATE_LIMITED`
 * changed nothing: it is sent once more with the same key after `Retry-After` (0.4.0), the button busy throughout.
 * On the answer `/me` is invalidated (never patched); the screen reads `newDropAlerts` from it.
 */
export function useDropAlerts({ api = appApi }: HomeDeps = {}) {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: ({ key }: { key: IdempotencyKey }) =>
      unwrap(
        api.PATCH("/me/preferences", {
          params: { header: idempotencyHeader(key) },
          body: { newDropAlerts: true },
        }),
      ),
    retry: shouldRetryRateLimited,
    retryDelay: (_failures, error) => rateLimitDelayMs(error) ?? 0,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.me }),
  });
  const { mutate } = mutation;
  const turnOn = useCallback(() => mutate({ key: newIdempotencyKey() }), [mutate]);
  const alerts: DropAlerts = {
    turnOn,
    isPending: mutation.isPending,
    isSuccess: mutation.isSuccess,
    isError: mutation.isError,
  };
  return alerts;
}

/** G2's alerts action, owned by the page (not the empty state, which a tab switch remounts). */
export interface DropAlerts {
  turnOn: () => void;
  isPending: boolean;
  isSuccess: boolean;
  isError: boolean;
}
