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
 * sent with `PATCH /me/preferences` (F02b plan, C3). With no choice on this phone, a first-time user keeps the
 * default and a returning one gets their saved language (ADR-F08). Renders nothing.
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
  const { status, consentRequired, identity } = useSession(session);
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
  // `consentRequired: false` while it runs; that is not consent. Both belong to one identity: after a hand-over the
  // next one starts with neither (F02e). If its consent is pending too, the language on screen when it consents is
  // sent, as for anyone who consents (C3); the session can't tell the same person signing in again from another.
  const wasPending = useRef(false);
  const sendChoice = useRef(false);
  const owner = useRef(identity);
  useEffect(() => {
    if (owner.current !== identity) {
      owner.current = identity;
      wasPending.current = false;
      sendChoice.current = false;
    }
    if (!signedIn) return;
    if (wasPending.current && !consentRequired) sendChoice.current = true;
    wasPending.current = consentRequired;
  }, [signedIn, consentRequired, identity]);

  // New rules, accepted before in some version: that user's saved language beats the default, which consent would
  // otherwise save over it. With no version yet the server's locale is only its column's default, so it doesn't.
  const savedBefore = signedIn && consentRequired && me?.consentVersion ? serverLocale : undefined;
  useEffect(() => {
    if (savedBefore && !store.isSet()) store.setLocale(toAppLocale(savedBefore));
  }, [savedBefore, store]);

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
