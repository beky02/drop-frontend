"use client";

import {
  ApiError,
  idempotencyHeader,
  isOutcomeUnknown,
  newIdempotencyKey,
  queryKeys,
  rateLimitDelayMs,
  shouldRetryMutation,
  shouldRetryRateLimited,
  toProblem,
  unwrap,
  type ApiClient,
  type IdempotencyKey,
  type Schemas,
} from "@drop/api";
import { useMutation, useQueryClient, type MutateOptions } from "@tanstack/react-query";
import { useCallback } from "react";
import { useActingAs, type Acting } from "../../lib/acting-as";
import { api as appApi, session as appSession } from "../../lib/api";
import type { Session } from "../../lib/session";
import { joinKeys as appJoinKeys, type JoinKeyStore } from "./join-key";

export interface JoinVariables {
  key: IdempotencyKey;
  /** Whose tap it was: every resend and "Try again" is sent as that identity, or not at all (F04c K1). */
  as: Acting;
  /** This action's attempts so far: `unanswered` once one may have charged (F04c K5). */
  attempts: { unanswered: boolean };
}

export type JoinCallbacks = MutateOptions<Schemas["JoinResult"], Error, JoinVariables>;

export interface JoinDeps {
  api?: ApiClient;
  keys?: JoinKeyStore;
  session?: Session;
}

/**
 * Whether the join is still the same action after this failure, so its key must be kept: the outcome is unknown
 * (NETWORK, UNKNOWN, a final RATE_LIMITED — the server may have joined), `INSUFFICIENT_FUNDS`, which A4b answers
 * with a top-up and the **same** key (contract: failures aren't stored, so the retry is evaluated again), or a 401 / 403
 * (the session and consent checks run before the replay, so they say nothing about an earlier attempt with this key;
 * F04c K5). Keys are per user, so keeping one is always safe. Any other coded answer is definitive: the next tap is a
 * new join with a new key.
 */
export function keepsJoinKey(error: unknown): boolean {
  if (isOutcomeUnknown(error)) return true;
  switch (toProblem(error).code) {
    case "INSUFFICIENT_FUNDS":
    case "UNAUTHENTICATED":
    case "CONSENT_REQUIRED":
    case "FORBIDDEN":
      return true;
    default:
      return false;
  }
}

/**
 * A4's join (`POST /drops/{dropId}/registrations`), owned by the page so its busy lock and key outlive the sheets (a
 * sheet reopened during a 429's wait shows the same busy button; F04a money note).
 *
 * - `join()` is a tap on "Pay ETB 10 & join" or the re-join after a top-up: the kept key when this join is still open
 *   (in `sessionStorage` by drop id, so a reload on the way back from telebirr keeps it), else a new one, stored before
 *   it is sent. A tap while one is in flight does nothing.
 * - Resends with the same variables: once after a lost answer (NETWORK, `shouldRetryMutation`; the server replays its
 *   stored 201) and once after a 429 of at most 10 s (`Retry-After`). `retry()` is G3's and the generic error's "Try
 *   again": the same variables again, never a new key.
 * - The key is dropped on 200/201 and on any definitive refusal; kept otherwise ({@link keepsJoinKey}).
 * - It is sent only as the identity of the render that was tapped, resends included (F04c K1), and a 403 `FORBIDDEN`
 *   after an attempt without an answer reads as unknown: that attempt may have charged (K5).
 * - Whatever the answer, the wallet, every list and this drop are refetched (never patched): the balance, "Joined" and
 *   the count on screen are the server's — also after an unknown outcome, when it may have charged.
 */
export function useJoin(
  dropId: string,
  { api = appApi, keys = appJoinKeys, session = appSession }: JoinDeps = {},
) {
  const acting = useActingAs(session);
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: async ({ key, as, attempts }: JoinVariables) => {
      try {
        return await unwrap(
          api.POST("/drops/{dropId}/registrations", {
            params: { path: { dropId }, header: idempotencyHeader(key) },
            middleware: as.middleware,
          }),
        );
      } catch (error) {
        const { code } = toProblem(error);
        if (code === "FORBIDDEN" && attempts.unanswered) {
          throw new ApiError({ code: "UNKNOWN" }, { cause: error });
        }
        if (code === "NETWORK" || code === "UNKNOWN") attempts.unanswered = true;
        throw error;
      }
    },
    retry: (failures, error) =>
      shouldRetryMutation(failures, error) || shouldRetryRateLimited(failures, error),
    retryDelay: (_failures, error) => rateLimitDelayMs(error) ?? 0,
    onSuccess: () => keys.clear(dropId),
    onError: (error) => {
      if (!keepsJoinKey(error)) keys.clear(dropId);
    },
    // Fire and forget: TanStack awaits a returned promise before it reports the answer, so returning the refetches
    // would keep the button busy — and G3 or "You're in!" hidden — until they finish, retries and all (review Q1).
    onSettled: () => {
      for (const queryKey of [queryKeys.wallet, queryKeys.allDrops, queryKeys.dropAll(dropId)]) {
        void queryClient.invalidateQueries({ queryKey });
      }
    },
  });

  const { mutate, isPending, isError, error, variables } = mutation;
  // Where the key lives when storage refuses it: the last attempt's variables, while that join is still open.
  const openKey = isError && keepsJoinKey(error) ? (variables?.key ?? null) : null;

  const join = useCallback(
    (callbacks?: JoinCallbacks) => {
      if (isPending) return;
      const key = keys.get(dropId) ?? openKey ?? newIdempotencyKey();
      keys.set(dropId, key);
      mutate({ key, as: acting, attempts: { unanswered: false } }, callbacks);
    },
    [acting, dropId, isPending, keys, mutate, openKey],
  );

  const retry = useCallback(
    (callbacks?: JoinCallbacks) => {
      if (isPending || !variables) return;
      mutate(variables, callbacks);
    },
    [isPending, mutate, variables],
  );

  return { join, retry, isPending };
}
