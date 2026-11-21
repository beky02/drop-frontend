"use client";

import {
  idempotencyHeader,
  newIdempotencyKey,
  queryKeys,
  rateLimitDelayMs,
  shouldRetryRateLimited,
  unwrap,
  type ApiClient,
  type IdempotencyKey,
} from "@drop/api";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { api as appApi } from "../../lib/api";

/**
 * The Joined sheet's "Also remind me by SMS": `PATCH /me/preferences {smsReminders}`. Each tap is one action with a
 * new Idempotency-Key (nothing is charged); a 429 is resent once with the same key after `Retry-After`, busy
 * throughout. The switch shows the server's value: this answer once it lands, else `/me` — which is invalidated, never
 * patched (Home's `useDropAlerts` pattern).
 */
export function useSmsReminders({ api = appApi }: { api?: ApiClient } = {}) {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: ({ key, on }: { key: IdempotencyKey; on: boolean }) =>
      unwrap(
        api.PATCH("/me/preferences", {
          params: { header: idempotencyHeader(key) },
          body: { smsReminders: on },
        }),
      ),
    retry: shouldRetryRateLimited,
    retryDelay: (_failures, error) => rateLimitDelayMs(error) ?? 0,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: queryKeys.me }),
  });
  const { mutate, isPending } = mutation;
  const set = useCallback(
    (on: boolean) => {
      if (!isPending) mutate({ key: newIdempotencyKey(), on });
    },
    [isPending, mutate],
  );
  return { set, isPending, saved: mutation.data?.smsReminders, isError: mutation.isError };
}
