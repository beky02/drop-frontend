"use client";

// V2 Home's reads and its one write (F26a). Server state only in TanStack Query (ADR-F11): nothing copied out.
import {
  meQuery,
  myDropsQuery,
  newIdempotencyKey,
  patchPreferences,
  queryKeys,
  rateLimitDelayMs,
  shouldRetryRateLimited,
  winnersQuery,
  type ApiClient,
  type IdempotencyKey,
} from "@drop/api";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";
import { useActingAs, type Acting } from "../../lib/acting-as";
import { api as appApi, session as appSession } from "../../lib/api";
import type { Session } from "../../lib/session";
import { useSettledSession } from "../../lib/use-settled-session";

export interface HomeDeps {
  api?: ApiClient;
  session?: Session;
}

/** `/me` (shared with the shell and LocaleSync): onboarding decides the Get started card. */
export function useMe({ api = appApi, session = appSession }: HomeDeps = {}) {
  const { signedIn } = useSettledSession(session);
  // `/me` changes only through the app's own writes, which invalidate it.
  return useQuery({ ...meQuery(api), enabled: signedIn, staleTime: Infinity });
}

/** Your drops (`GET /me/drops?tab=active`, B22): only with a session. */
export function useMyDrops({ api = appApi, session = appSession }: HomeDeps = {}) {
  const { signedIn } = useSettledSession(session);
  return useQuery({ ...myDropsQuery(api, "active"), enabled: signedIn });
}

/** The latest winners (`GET /winners`, B23): public, read once the session has settled. */
export function useWinners({ api = appApi, session = appSession }: HomeDeps = {}) {
  const { settled } = useSettledSession(session);
  return useQuery({ ...winnersQuery(api), enabled: settled });
}

/**
 * "Don't show on Home" (F26a AC2): `PATCH /me/preferences {homeChecklistHidden: true}` with one Idempotency-Key per
 * action, kept until it succeeds (the rate-limit retry and the error line's Try again reuse it). The card goes on the
 * server's 200; `/me` is invalidated then, never patched.
 */
export function useHideChecklist({ api = appApi, session = appSession }: HomeDeps = {}) {
  const queryClient = useQueryClient();
  const acting = useActingAs(session);
  const key = useRef<IdempotencyKey | null>(null);
  const mutation = useMutation({
    mutationFn: ({ key, as }: { key: IdempotencyKey; as: Acting }) =>
      patchPreferences(api, {
        key,
        body: { homeChecklistHidden: true },
        middleware: as.middleware,
      }),
    retry: shouldRetryRateLimited,
    retryDelay: (_failures, error) => rateLimitDelayMs(error) ?? 0,
    onSuccess: () => {
      key.current = null;
      return queryClient.invalidateQueries({ queryKey: queryKeys.me });
    },
  });
  const hide = () => {
    key.current ??= newIdempotencyKey();
    mutation.mutate({ key: key.current, as: acting });
  };
  return {
    hide,
    isPending: mutation.isPending,
    isError: mutation.isError,
    isSuccess: mutation.isSuccess,
  };
}
