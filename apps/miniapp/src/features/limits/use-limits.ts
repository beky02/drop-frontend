"use client";

import {
  ApiError,
  RATE_LIMIT_MAX_WAIT_S,
  idempotencyHeader,
  isOutcomeUnknown,
  newIdempotencyKey,
  queryKeys,
  rateLimitDelayMs,
  shouldRetryRateLimited,
  unwrap,
  type ApiClient,
  type IdempotencyKey,
} from "@drop/api";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useCallback, useRef } from "react";
import { useActingAs, type Acting } from "../../lib/acting-as";
import type { Session } from "../../lib/session";
import type { LimitKind } from "./limit-input";

export type BreakDuration = "24h" | "7d" | "30d" | "6m";
export type LimitAction = { kind: LimitKind; valueSantim: number };

interface Deps {
  api: ApiClient;
  session: Session;
}

/**
 * The busy answer's wait (503 `INTERNAL` with `Retry-After`: a request with this key is still running, nothing
 * changed), when short enough to wait through. Matched on the status and code, never the `detail` text.
 */
function busyDelayMs(error: unknown): number | null {
  if (!(error instanceof ApiError)) return null;
  const { problem } = error;
  const seconds = problem.code === "UNKNOWN" ? problem.retryAfterS : undefined;
  return seconds !== undefined && seconds <= RATE_LIMIT_MAX_WAIT_S ? seconds * 1000 : null;
}

/**
 * One write of My limits with one Idempotency-Key per action (F10a plan, Design): the key is made at the confirm tap.
 * After an unknown outcome (no answer, a 5xx without one) the server may have done it, so the key is kept and the next
 * confirm of the same action sends it again; any definitive answer ends the action, and the next confirm is new. A
 * short 429 is sent again with the same key, and so is the busy 503 (contract 0.13.22, B21e: a repeat while the key's
 * first request still runs answers 503 `INTERNAL` + `Retry-After` at once; nothing changed, so the same key goes again
 * after it). `/me` is read again after every outcome and the write stays pending
 * until that read lands, so the page only ever shows the server's state (rule 2).
 */
function useKeyedWrite<A, R>(
  { session }: Deps,
  send: (action: A, key: IdempotencyKey, as: Acting) => Promise<R>,
  same: (a: A, b: A) => boolean,
) {
  const queryClient = useQueryClient();
  const acting = useActingAs(session);
  /** The action whose outcome is unknown, and its key. */
  const open = useRef<{ action: A; key: IdempotencyKey } | null>(null);
  const mutation = useMutation({
    mutationFn: ({ action, key, as }: { action: A; key: IdempotencyKey; as: Acting }) =>
      send(action, key, as),
    retry: (failures, error) =>
      shouldRetryRateLimited(failures, error) || (failures < 1 && busyDelayMs(error) !== null),
    retryDelay: (_failures, error) => rateLimitDelayMs(error) ?? busyDelayMs(error) ?? 0,
    onSettled: (_data, error, { key }) => {
      if (open.current?.key === key && !(error && isOutcomeUnknown(error))) open.current = null;
      return queryClient.invalidateQueries({ queryKey: queryKeys.me });
    },
  });
  const { mutateAsync } = mutation;
  const run = useCallback(
    (action: A) => {
      const kept = open.current && same(open.current.action, action) ? open.current.key : null;
      const key = kept ?? newIdempotencyKey();
      open.current = { action, key };
      return mutateAsync({ action, key, as: acting });
    },
    [mutateAsync, acting, same],
  );
  return { run, isPending: mutation.isPending, error: mutation.error, reset: mutation.reset };
}

const sameLimit = (a: LimitAction, b: LimitAction) =>
  a.kind === b.kind && a.valueSantim === b.valueSantim;
const sameBreak = (a: BreakDuration, b: BreakDuration) => a === b;

/** `PUT /me/limits` with one limit: lower it now, or ask to raise it (in effect 24 h later). Answers `Limits`. */
export function useSetLimit(deps: Deps) {
  const { api } = deps;
  const send = useCallback(
    ({ kind, valueSantim }: LimitAction, key: IdempotencyKey, as: Acting) =>
      unwrap(
        api.PUT("/me/limits", {
          params: { header: idempotencyHeader(key) },
          body:
            kind === "daily"
              ? { dailyLimitSantim: valueSantim }
              : { monthlyLimitSantim: valueSantim },
          middleware: as.middleware,
        }),
      ),
    [api],
  );
  return useKeyedWrite(deps, send, sameLimit);
}

/** `POST /me/break`: a 24 h / 7 d / 30 d break, or the 6-month self-exclusion. Answers `{ breakUntil }`. */
export function useTakeBreak(deps: Deps) {
  const { api } = deps;
  const send = useCallback(
    (duration: BreakDuration, key: IdempotencyKey, as: Acting) =>
      unwrap(
        api.POST("/me/break", {
          params: { header: idempotencyHeader(key) },
          body: { duration },
          middleware: as.middleware,
        }),
      ),
    [api],
  );
  return useKeyedWrite(deps, send, sameBreak);
}
