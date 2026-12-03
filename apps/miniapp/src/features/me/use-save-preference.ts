"use client";

import {
  idempotencyHeader,
  newIdempotencyKey,
  queryKeys,
  unwrap,
  type ApiClient,
  type IdempotencyKey,
  type Schemas,
  resendAfterWait,
  keyedWriteResendDelayMs,
  PREFERENCES_SCOPE,
  writeSavedPreferences,
} from "@drop/api";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { useActingAs, type Acting } from "../../lib/acting-as";
import type { Session } from "../../lib/session";

/** Me's two account switches (H0 Account): "Drop alerts" and "Show my phone to others". */
export type SwitchPreference = "newDropAlerts" | "showMaskedPhone";

/** The PATCH body for one switch, typed against the contract field by field (review Q8). */
const bodyOf = (field: SwitchPreference, value: boolean): Schemas["PreferencesPatch"] =>
  field === "newDropAlerts" ? { newDropAlerts: value } : { showMaskedPhone: value };

/**
 * One switch's save (moved from V1 Settings, F10a; F30a): `PATCH /me/preferences` with only that field and a new
 * Idempotency-Key per tap, sent as the identity that tapped. A short 429 or the busy 503 is sent again once with the same key
 * after its `Retry-After` (`resendAfterWait`, F41). The answer is the saved preferences: written into `/me` in place of
 * reading it again (F57b, the owner's "use those numbers"), so the switch shows the server's value as the answer lands;
 * a refusal or an unknown outcome reads `/me` again, and the save stays pending until that read lands (rule 2). One at a
 * time with the other preference writes, so the answers land in order. A failure calls `onError` (Me toasts, one per switch: F10a Q5); the switch still shows the server's value.
 * Setting a boolean twice is harmless, so after a failure the next tap is a new action with a new key.
 */
export function useSavePreference(
  field: SwitchPreference,
  { api, session, onError }: { api: ApiClient; session: Session; onError?: () => void },
) {
  const queryClient = useQueryClient();
  const acting = useActingAs(session);
  const mutation = useMutation({
    mutationFn: ({ value, key, as }: { value: boolean; key: IdempotencyKey; as: Acting }) =>
      unwrap(
        api.PATCH("/me/preferences", {
          params: { header: idempotencyHeader(key) },
          body: bodyOf(field, value),
          middleware: as.middleware,
        }),
      ),
    // F41's rule, the "come back" part: once, with the same key, after a short 429 or the busy 503.
    retry: resendAfterWait,
    retryDelay: keyedWriteResendDelayMs,
    scope: PREFERENCES_SCOPE,
    onError: (_error, { as }) => {
      if (as.current()) onError?.();
    },
    onSettled: (saved, error, { as }) => {
      if (!as.current()) return; // a hand-over: the next identity's /me isn't this answer's
      return saved && !error
        ? writeSavedPreferences(queryClient, saved)
        : queryClient.invalidateQueries({ queryKey: queryKeys.me });
    },
  });
  const { mutate } = mutation;
  const save = useCallback(
    (value: boolean) => mutate({ value, key: newIdempotencyKey(), as: acting }),
    [mutate, acting],
  );
  return { save, busy: mutation.isPending };
}
