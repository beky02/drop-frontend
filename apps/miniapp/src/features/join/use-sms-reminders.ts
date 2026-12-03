"use client";

import {
  idempotencyHeader,
  newIdempotencyKey,
  queryKeys,
  unwrap,
  type ApiClient,
  type IdempotencyKey,
  keyedWriteResendDelayMs,
  resendAfterWait,
  PREFERENCES_SCOPE,
  writeSavedPreferences,
  isOutcomeUnknown,
} from "@drop/api";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { useActingAs, type Acting } from "../../lib/acting-as";
import { api as appApi, session as appSession } from "../../lib/api";
import type { Session } from "../../lib/session";

/**
 * The Joined sheet's "Also remind me by SMS": `PATCH /me/preferences {smsReminders}`. Each tap is one action with a
 * new Idempotency-Key (nothing is charged); a 429 or the busy 503 is resent once with the same key after `Retry-After` (F42), busy
 * throughout. The switch shows the server's value: this answer once it lands, written into `/me`'s preferences (F57b,
 * the owner's "use those numbers"), else `/me`. Sent only as the identity that tapped, the resend included (F04c K1).
 */
export function useSmsReminders({
  api = appApi,
  session = appSession,
}: { api?: ApiClient; session?: Session } = {}) {
  const acting = useActingAs(session);
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: ({ key, on, as }: { key: IdempotencyKey; on: boolean; as: Acting }) =>
      unwrap(
        api.PATCH("/me/preferences", {
          params: { header: idempotencyHeader(key) },
          body: { smsReminders: on },
          middleware: as.middleware,
        }),
      ),
    // A short 429 or the busy 503 goes again once with the same key after its Retry-After, as Me's switches (F41, F42).
    retry: resendAfterWait,
    retryDelay: keyedWriteResendDelayMs,
    scope: PREFERENCES_SCOPE,
    onSuccess: (saved, { as }) => {
      if (as.current()) void writeSavedPreferences(queryClient, saved);
    },
    // An unknown outcome may have saved it: `/me` is read again (it lives 5 min, F57b review S3).
    onError: (error, { as }) => {
      if (as.current() && isOutcomeUnknown(error))
        void queryClient.invalidateQueries({ queryKey: queryKeys.me });
    },
  });
  const { mutate, isPending } = mutation;
  const set = useCallback(
    (on: boolean) => {
      if (!isPending) mutate({ key: newIdempotencyKey(), on, as: acting });
    },
    [acting, isPending, mutate],
  );
  return { set, isPending, saved: mutation.data?.smsReminders, isError: mutation.isError };
}
