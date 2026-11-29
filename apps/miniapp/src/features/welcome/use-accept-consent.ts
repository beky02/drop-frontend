"use client";

import {
  ApiError,
  RATE_LIMIT_MAX_WAIT_S,
  idempotencyHeader,
  isOutcomeUnknown,
  newIdempotencyKey,
  queryKeys,
  toProblem,
  unwrap,
  type ApiClient,
  type IdempotencyKey,
} from "@drop/api";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useCallback, useRef } from "react";
import { useActingAs, type Acting } from "../../lib/acting-as";
import { api as appApi, session as appSession } from "../../lib/api";
import type { Session } from "../../lib/session";
import { CONSENT_VERSION } from "./consent-version";

/**
 * The busy answer's wait (contract 0.13.22: a same-key repeat while the first still runs answers 503 `INTERNAL` with
 * `Retry-After`; nothing was changed), when short enough to wait through. Read from the status and code — toProblem's
 * `retryAfterS` is only ever on that answer — never from the `detail` text.
 */
function busyDelayMs(error: unknown): number | null {
  const problem = toProblem(error);
  const seconds =
    error instanceof ApiError && problem.code === "UNKNOWN" ? problem.retryAfterS : undefined;
  return seconds !== undefined && seconds <= RATE_LIMIT_MAX_WAIT_S ? seconds * 1000 : null;
}

/** How many busy answers in a row are waited through before the screen says it couldn't save. */
const BUSY_RESENDS = 3;

export interface ConsentDeps {
  api?: ApiClient;
  session?: Session;
}

/**
 * "Get started" on the consent view: `POST /me/consent` with `CONSENT_VERSION` and the user's own 18+ statement —
 * `accept(isAdult)` sends nothing unless it is `true` (the contract's `const`), so no caller can claim it for the user.
 * One acceptance is one action with one Idempotency-Key, created at the first tap and re-sent on every tap until a
 * definitive answer: after `NETWORK` or `UNKNOWN` the server may have recorded it, so the retry must get the replay;
 * after a coded refusal the next tap is a new action with a new key (frontend-patterns). No automatic retry (the
 * contract documents no replay for this operation), except the busy 503 (contract 0.13.22): resent by itself with the
 * same key after its `Retry-After`, up to BUSY_RESENDS times, the button busy meanwhile. Only the `204` marks the
 * session consented and refetches `/me` (invalidated, never patched); `SessionGate` then takes the user on and
 * `LocaleSync` saves a language chosen before. It is the statement of the identity that tapped: sent only as it, and a
 * 204 after a hand-over marks nobody (F04c K6).
 */
export function useAcceptConsent({ api = appApi, session = appSession }: ConsentDeps = {}) {
  const queryClient = useQueryClient();
  const acting = useActingAs(session);
  const pendingKey = useRef<IdempotencyKey | null>(null);
  const mutation = useMutation({
    mutationFn: ({ key, as }: { key: IdempotencyKey; as: Acting }) =>
      unwrap(
        api.POST("/me/consent", {
          params: { header: idempotencyHeader(key) },
          body: { version: CONSENT_VERSION, isAdult: true },
          middleware: as.middleware,
        }),
      ),
    // The same variables, so the same key: the busy answer changed nothing, and the first may still be running.
    retry: (failures, error) => failures < BUSY_RESENDS && busyDelayMs(error) !== null,
    retryDelay: (_failures, error) => busyDelayMs(error) ?? 0,
    onSuccess: (_data, { as }) => {
      if (!as.current()) return;
      session.markConsented();
      void queryClient.invalidateQueries({ queryKey: queryKeys.me });
    },
    onSettled: (_data, error) => {
      if (!error || !isOutcomeUnknown(error)) pendingKey.current = null;
    },
  });
  const { mutate } = mutation;

  const accept = useCallback(
    (isAdult: boolean) => {
      if (isAdult !== true) return;
      pendingKey.current ??= newIdempotencyKey();
      mutate({ key: pendingKey.current, as: acting });
    },
    [acting, mutate],
  );

  return { accept, isPending: mutation.isPending, error: mutation.error };
}
