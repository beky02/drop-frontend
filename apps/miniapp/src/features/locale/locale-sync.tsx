"use client";

import { meQuery, type ApiClient } from "@drop/api";
import { localeStore, toAppLocale, type LocaleStore } from "@drop/i18n";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { api as appApi, session as appSession } from "../../lib/api";
import type { Session } from "../../lib/session";
import { useSession } from "../../lib/session-gate";
import { useChangeLocale } from "./use-change-locale";

/**
 * Keeps the app's locale on the user's `/me` preference once signed in (the cache only paints the first frame). While
 * consent is pending the user's own choice wins, and when consent arrives a choice that differs from the server's is
 * sent with `PATCH /me/preferences` (F02b plan, C3). Renders nothing.
 */
export function LocaleSync({
  api = appApi,
  session = appSession,
  store = localeStore,
}: {
  api?: ApiClient;
  session?: Session;
  store?: LocaleStore;
}) {
  const { status, consentRequired } = useSession(session);
  const signedIn = status === "signed-in";
  // The locale changes only through our own PATCH, which invalidates /me: no refetch when the page comes back.
  const { data: me } = useQuery({
    ...meQuery(api),
    enabled: signedIn,
    refetchOnWindowFocus: false,
  });
  const serverLocale = me?.preferences.locale;
  const { changeLocale } = useChangeLocale({ api, session, store });

  // Consent arrived: pending while signed in, then not pending while signed in. A re-sign-in in between publishes
  // `consentRequired: false` while it runs; that is not consent.
  const wasPending = useRef(false);
  const sendChoice = useRef(false);
  useEffect(() => {
    if (!signedIn) return;
    if (wasPending.current && !consentRequired) sendChoice.current = true;
    wasPending.current = consentRequired;
  }, [signedIn, consentRequired]);

  useEffect(() => {
    if (!signedIn || !serverLocale || consentRequired) return;
    const server = toAppLocale(serverLocale);
    if (sendChoice.current) {
      sendChoice.current = false;
      const chosen = store.getLocale();
      if (chosen !== server) {
        // If it can't be saved, the screen follows the server (the server is right); the user can choose again.
        changeLocale(chosen, { onError: () => store.setLocale(server) });
        return;
      }
    }
    store.setLocale(server);
  }, [signedIn, serverLocale, consentRequired, changeLocale, store]);

  return null;
}
