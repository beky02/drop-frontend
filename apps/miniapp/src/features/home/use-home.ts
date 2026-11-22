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
import { useActingAs, type Acting } from "../../lib/acting-as";
import { api as appApi, session as appSession } from "../../lib/api";
import type { Session } from "../../lib/session";
import { useSettledSession } from "../../lib/use-settled-session";

export interface HomeDeps {
  api?: ApiClient;
  session?: Session;
}

/** One tab's first page (`GET /drops?status=`), once the session has settled. */
export function useDrops(tab: DropsTab, { api = appApi, session = appSession }: HomeDeps = {}) {
  const { settled, signedIn } = useSettledSession(session);
  return useQuery({ ...dropsQuery(api, tab, signedIn), enabled: settled });
}

/** The balance and free bids for the header chips: only with a session (`GET /wallet` needs one). */
export function useWallet({ api = appApi, session = appSession }: HomeDeps = {}) {
  const { signedIn } = useSettledSession(session);
  return useQuery({ ...walletQuery(api), enabled: signedIn });
}

/** `/me` (shared with LocaleSync): whether drop alerts are already on. */
export function useMe({ api = appApi, session = appSession }: HomeDeps = {}) {
  const { signedIn } = useSettledSession(session);
  // `/me` changes only through the app's own writes, which invalidate it: an empty tab's remount never refetches it.
  return useQuery({ ...meQuery(api), enabled: signedIn, staleTime: Infinity });
}

/**
 * G2's "Turn on drop alerts": `PATCH /me/preferences {newDropAlerts: true}`. Each tap is one action with a new
 * Idempotency-Key (the change is the same however often it lands, and nothing is charged). A 429 `RATE_LIMITED`
 * changed nothing: it is sent once more with the same key after `Retry-After` (0.4.0), the button busy throughout.
 * On the answer `/me` is invalidated (never patched); the screen reads `newDropAlerts` from it. Sent only as the
 * identity that tapped, the resend included (F04c K1).
 */
export function useDropAlerts({ api = appApi, session = appSession }: HomeDeps = {}) {
  const acting = useActingAs(session);
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: ({ key, as }: { key: IdempotencyKey; as: Acting }) =>
      unwrap(
        api.PATCH("/me/preferences", {
          params: { header: idempotencyHeader(key) },
          body: { newDropAlerts: true },
          middleware: as.middleware,
        }),
      ),
    retry: shouldRetryRateLimited,
    retryDelay: (_failures, error) => rateLimitDelayMs(error) ?? 0,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.me }),
  });
  const { mutate } = mutation;
  const turnOn = useCallback(
    () => mutate({ key: newIdempotencyKey(), as: acting }),
    [acting, mutate],
  );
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
