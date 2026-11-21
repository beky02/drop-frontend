"use client";

import {
  idempotencyHeader,
  isOutcomeUnknown,
  newIdempotencyKey,
  queryKeys,
  unwrap,
  type ApiClient,
  type IdempotencyKey,
} from "@drop/api";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useCallback, useRef } from "react";
import { api as appApi, session as appSession } from "../../lib/api";
import type { Session } from "../../lib/session";

/**
 * The version of the rules text A1 shows — `welcome.*` in @drop/i18n — sent with `POST /me/consent`. Change the two
 * together: new rules are new consent. The date the text was approved (F02c plan gate); the contract has no way to
 * learn the server's current version yet (contract request 009).
 */
export const CONSENT_VERSION = "2026-11-21";

export interface ConsentDeps {
  api?: ApiClient;
  session?: Session;
}

/**
 * "Get started" on A1: `POST /me/consent` with `isAdult: true` (the caller only offers it once the 18+ box is
 * ticked). One acceptance is one action with one Idempotency-Key, created at the first tap and re-sent on every tap
 * until a definitive answer: after `NETWORK` or `UNKNOWN` the server may have recorded it, so the retry must get the
 * replay; after a coded refusal the next tap is a new action with a new key (frontend-patterns). No automatic retry:
 * the contract documents no replay for this operation. Only the `204` marks the session consented and refetches `/me`
 * (invalidated, never patched); `SessionGate` then takes the user Home and `LocaleSync` saves a language chosen on A1.
 */
export function useAcceptConsent({ api = appApi, session = appSession }: ConsentDeps = {}) {
  const queryClient = useQueryClient();
  const pendingKey = useRef<IdempotencyKey | null>(null);
  const mutation = useMutation({
    mutationFn: ({ key }: { key: IdempotencyKey }) =>
      unwrap(
        api.POST("/me/consent", {
          params: { header: idempotencyHeader(key) },
          body: { version: CONSENT_VERSION, isAdult: true },
        }),
      ),
    onSuccess: () => {
      session.markConsented();
      void queryClient.invalidateQueries({ queryKey: queryKeys.me });
    },
    onSettled: (_data, error) => {
      if (!error || !isOutcomeUnknown(error)) pendingKey.current = null;
    },
  });
  const { mutate } = mutation;

  const accept = useCallback(() => {
    pendingKey.current ??= newIdempotencyKey();
    mutate({ key: pendingKey.current });
  }, [mutate]);

  return { accept, isPending: mutation.isPending, error: mutation.error };
}
