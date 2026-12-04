"use client";

// V2 Home's reads and its one write (F26a). Server state only in TanStack Query (ADR-F11): nothing copied out.
import {
  meQuery,
  myDropsQuery,
  isOutcomeUnknown,
  readOnMountWhenMarked,
  newIdempotencyKey,
  patchPreferences,
  queryKeys,
  winnersQuery,
  type ApiClient,
  type IdempotencyKey,
  keyedWriteResendDelayMs,
  resendAfterWait,
  PREFERENCES_SCOPE,
  writeSavedPreferences,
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
  // Read on a visit only without an answer or once marked (F75b: private reads only after the user's action, on a return
  // or when missing): a join marks `/me` (`onboarding.dropJoined`, use-join.ts), as a bid and a close do.
  return useQuery({ ...meQuery(api), refetchOnMount: readOnMountWhenMarked, enabled: signedIn });
}

/** Your drops (`GET /me/drops?tab=active`, B22): only with a session. */
export function useMyDrops({ api = appApi, session = appSession }: HomeDeps = {}) {
  const { signedIn } = useSettledSession(session);
  // A join, a bid and a close mark it; a mount past its 2 min alone reads nothing (F75b); a return does.
  return useQuery({
    ...myDropsQuery(api, "active"),
    refetchOnMount: readOnMountWhenMarked,
    enabled: signedIn,
  });
}

/** The latest winners (`GET /winners`, B23): public, read once the session has settled. */
export function useWinners({ api = appApi, session = appSession }: HomeDeps = {}) {
  const { settled } = useSettledSession(session);
  return useQuery({ ...winnersQuery(api), enabled: settled });
}

/**
 * "Don't show on Home" (F26a AC2): `PATCH /me/preferences {homeChecklistHidden: true}` with one Idempotency-Key per
 * action, kept until it succeeds (the rate-limit retry and the error line's Try again reuse it). The card goes on the
 * server's 200 that says it is hidden (`hidden`); its answer, the saved preferences, is written into `/me` (F57b). A 200 without the field
 * is the stored answer of a patch first sent before 0.13.29, which didn't hide it (the contract): not hidden, and the
 * next tap is a new action (F47).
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
    // A short 429 or the busy 503 goes again once with the same key after its Retry-After, as Me's switches (F41, F42).
    retry: resendAfterWait,
    retryDelay: keyedWriteResendDelayMs,
    scope: PREFERENCES_SCOPE,
    onSuccess: (saved, { as }) => {
      key.current = null;
      // The answer is the saved preferences: written into `/me`, not read again (F57b); the card goes on the 200.
      if (as.current()) void writeSavedPreferences(queryClient, saved);
    },
    onError: (error) => {
      // A definite refusal: the next tap is a new action with a new key (review Q6). No answer, a 429 or the busy 503
      // (any wait): the outcome is unknown, so Try again keeps the key (rule 5).
      if (!isOutcomeUnknown(error)) key.current = null;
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
    hidden: mutation.data?.homeChecklistHidden === true,
  };
}
