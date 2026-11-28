"use client";

import {
  markNotificationsRead,
  newIdempotencyKey,
  queryKeys,
  rateLimitDelayMs,
  shouldRetryMutation,
  shouldRetryRateLimited,
  type ApiClient,
  type IdempotencyKey,
  type MarkReadBody,
} from "@drop/api";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { useActingAs, type Acting } from "../../lib/acting-as";
import type { Session } from "../../lib/session";

/** A resend the contract allows: once when no answer came, once after a short 429. The same variables, the same key. */
const retry = (failures: number, error: unknown) =>
  shouldRetryMutation(failures, error) || shouldRetryRateLimited(failures, error);
const retryDelay = (_failures: number, error: unknown) => rateLimitDelayMs(error) ?? 0;

/**
 * H3's two writes (plan D4, D7): a row's read mark (`{ids: [id]}`, sent at the tap, not awaited: the row's link goes
 * on) and Mark all read (`{all: true, upTo}`). One new Idempotency-Key per tap, made at the tap and kept by TanStack's
 * resends; sent as the identity that tapped. After either, whatever the outcome, the inbox (both tabs) and `/me` (the
 * bell) are read again, never patched (rule 2); Mark all read stays busy until that read lands, so its dots never come
 * back for a frame. A row already read sends nothing (the row doesn't call `markOne`).
 */
export function useMarkRead({ api, session }: { api: ApiClient; session: Session }) {
  const queryClient = useQueryClient();
  const acting = useActingAs(session);
  const reread = useCallback(
    () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.notificationsRoot }),
        queryClient.invalidateQueries({ queryKey: queryKeys.me }),
      ]),
    [queryClient],
  );
  const write = ({ body, key, as }: { body: MarkReadBody; key: IdempotencyKey; as: Acting }) =>
    markNotificationsRead(api, { key, body, middleware: as.middleware });

  const one = useMutation({ mutationFn: write, retry, retryDelay, onSettled: reread });
  // On any outcome (review Q2): a lost answer may have marked everything read.
  const all = useMutation({ mutationFn: write, retry, retryDelay, onSettled: reread });

  const { mutate: markOneNow } = one;
  const { mutate: markAllNow } = all;
  const markOne = useCallback(
    (id: string) => markOneNow({ body: { ids: [id] }, key: newIdempotencyKey(), as: acting }),
    [markOneNow, acting],
  );
  const markAll = useCallback(
    (upTo: string) =>
      markAllNow({ body: { all: true, upTo }, key: newIdempotencyKey(), as: acting }),
    [markAllNow, acting],
  );
  return { markOne, markAll, allBusy: all.isPending, allFailed: all.isError };
}
