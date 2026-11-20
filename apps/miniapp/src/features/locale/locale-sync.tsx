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
  const { data: me } = useQuery({ ...meQuery(api), enabled: status === "signed-in" });
  const { changeLocale } = useChangeLocale({ api, session, store });

  // Consent just arrived: the next /me decides whether the user's choice must be sent.
  const wasRequired = useRef(consentRequired);
  const sendChoice = useRef(false);
  useEffect(() => {
    if (wasRequired.current && !consentRequired) sendChoice.current = true;
    wasRequired.current = consentRequired;
  }, [consentRequired]);

  useEffect(() => {
    if (!me || consentRequired) return;
    const server = toAppLocale(me.preferences.locale);
    if (sendChoice.current) {
      sendChoice.current = false;
      const chosen = store.getLocale();
      if (chosen !== server) return changeLocale(chosen);
    }
    store.setLocale(server);
  }, [me, consentRequired, changeLocale, store]);

  return null;
}
