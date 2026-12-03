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
} from "@drop/api";
import { localeStore, toAppLocale, type Locale, type LocaleStore } from "@drop/i18n";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useCallback, useRef } from "react";
import { useActingAs, type Acting } from "../../lib/acting-as";
import { api as appApi, session as appSession } from "../../lib/api";
import type { Session } from "../../lib/session";
import { useSession } from "../../lib/session-gate";

export interface LocaleDeps {
  api?: ApiClient;
  session?: Session;
  store?: LocaleStore;
}

/**
 * Change the language (Me's language sheet, F30a; A1's switch in F02c). Signed in and consented: the screen changes at
 * once (the handoff's H0: "re-renders immediately"; the locale is no money or live state), then `PATCH
 * /me/preferences` with a new Idempotency-Key per change; on the `200` the screen takes the locale the server
 * answered, then `/me` is invalidated (never patched). A failed save keeps the choice on screen for this visit and
 * calls `onError` (the sheet toasts); LocaleSync's own send after consent passes an `onError` that puts the server's
 * locale back. Before consent the server refuses writes (drop-backend B04), so the change
 * is local — screen and cache — and LocaleSync sends it right after consent (F02b plan, C3). Without a session
 * (outside telebirr, a failed sign-in) it is local too: there is nothing to save it with. The PATCH is sent only as
 * the identity that chose (F04c K1), and an answer that lands after a hand-over changes nothing on the screen (K6).
 */
export function useChangeLocale({
  api = appApi,
  session = appSession,
  store = localeStore,
}: LocaleDeps = {}) {
  const queryClient = useQueryClient();
  const acting = useActingAs(session);
  const { status, consentRequired } = useSession(session);
  // Only the latest change speaks for the screen: an earlier answer (the sheet stays open, so two quick taps race)
  // neither puts its locale back nor re-reads /me under the newer choice (review Q5/L6).
  const latest = useRef<IdempotencyKey | null>(null);
  const mutation = useMutation({
    mutationFn: ({ locale, key, as }: { locale: Locale; key: IdempotencyKey; as: Acting }) =>
      unwrap(
        api.PATCH("/me/preferences", {
          params: { header: idempotencyHeader(key) },
          body: { locale },
          middleware: as.middleware,
        }),
      ),
    // One change at a time: a quick second choice waits for the first to settle, so the server's last write is the
    // user's last tap (review Q5/L6).
    scope: PREFERENCES_SCOPE,
    // A short 429 or the busy 503 goes again once with the same key after its Retry-After, as Me's switches (F41, F42).
    retry: resendAfterWait,
    retryDelay: keyedWriteResendDelayMs,
    onSuccess: (preferences, { as, key }) => {
      if (as.current() && latest.current === key) store.setLocale(toAppLocale(preferences.locale));
    },
    // The answer is the saved preferences: written into `/me`; anything else reads it again (F57b).
    onSettled: (saved, error, { key, as }) => {
      if (latest.current !== key || !as.current()) return;
      if (saved && !error) void writeSavedPreferences(queryClient, saved);
      else void queryClient.invalidateQueries({ queryKey: queryKeys.me });
    },
  });
  const { mutate } = mutation;

  const changeLocale = useCallback(
    (locale: Locale, options?: { onError?: () => void }) => {
      store.setLocale(locale);
      if (status !== "signed-in" || consentRequired) return;
      const key = newIdempotencyKey();
      latest.current = key;
      mutate(
        { locale, key, as: acting },
        {
          onError: () => {
            if (acting.current() && latest.current === key) options?.onError?.();
          },
        },
      );
    },
    [status, consentRequired, acting, mutate, store],
  );

  return { changeLocale, isPending: mutation.isPending, error: mutation.error };
}
