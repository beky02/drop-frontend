"use client";

import { useLayoutEffect, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { IntlProvider, type IntlError } from "use-intl";
import { inLocale, type Namespaces } from "./namespaces";

/** The languages with messages. */
export type Locale = "am" | "en";

/** The contract's `Preferences.locale`. */
export type ServerLocale = "am" | "en" | "om";

/** What anyone without a saved language reads (ADR-F08). A saved one always wins. */
export const DEFAULT_LOCALE: Locale = "en";

/**
 * Where the last locale is cached for the first paint, before `/me` answers (ADR-F05). It holds the locale and
 * nothing else from `/me` (F02a security review). One of the two `localStorage` keys in the apps (lint; the other is
 * the client stores' `drop.devicePrefs.v1`, through apps/miniapp/src/state/storage.ts). `.v2` since English
 * became the default (ADR-F08): `drop.locale` also holds the old default, which would read as the user's choice.
 * Change the key again if the default changes again.
 */
export const LOCALE_STORAGE_KEY = "drop.locale.v2";

/** Drops run on Addis Ababa time. */
export const TIME_ZONE = "Africa/Addis_Ababa";

/** The server's locale as one with messages: Afaan Oromo reads Amharic until it has its own (F02b plan). */
export function toAppLocale(locale: ServerLocale): Locale {
  return locale === "en" ? "en" : "am";
}

type ReadStorage = Pick<Storage, "getItem">;
type ReadWriteStorage = Pick<Storage, "getItem" | "setItem">;

/** The cached locale, or null. Storage can be missing or throw (private mode, blocked site data, WebView policies). */
function readSaved(getStorage: () => ReadStorage | undefined): Locale | null {
  try {
    const value = getStorage()?.getItem(LOCALE_STORAGE_KEY);
    return value === "am" || value === "en" ? value : null;
  } catch {
    return null;
  }
}

/** The cached locale, or the default when there is none or it can't be read. */
export function readCachedLocale(getStorage: () => ReadStorage | undefined): Locale {
  return readSaved(getStorage) ?? DEFAULT_LOCALE;
}

export interface LocaleStore {
  /** The current locale: the last one set, else the cache, else the default. */
  getLocale(): Locale;
  /** Whether a language was set, now or on an earlier load. False means the screen only shows the default. */
  isSet(): boolean;
  /** Switch the screen and cache the choice for the next first paint. */
  setLocale(locale: Locale): void;
  subscribe(listener: () => void): () => void;
}

/** A locale the app sets (from `/me`, a `PATCH /me/preferences` answer) and the provider follows. */
export function createLocaleStore(getStorage: () => ReadWriteStorage | undefined): LocaleStore {
  let current: Locale | null = null;
  let wasSet = false; // also when storage can't keep it
  const listeners = new Set<() => void>();
  return {
    getLocale: () => (current ??= readCachedLocale(getStorage)),
    isSet: () => wasSet || readSaved(getStorage) !== null,
    setLocale(locale) {
      const changed = (current ?? readCachedLocale(getStorage)) !== locale;
      current = locale;
      wasSet = true;
      try {
        getStorage()?.setItem(LOCALE_STORAGE_KEY, locale);
      } catch {
        // Blocked storage: the screen still switches; the next first paint is the default until /me answers.
      }
      if (changed) for (const listener of listeners) listener();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

const browserStorage = () => (typeof window === "undefined" ? undefined : window.localStorage);

/**
 * The app's one locale store. Only the mini-app's LocaleSync and useChangeLocale set it, from the server's answers;
 * screens change the language with useChangeLocale, never here.
 */
export const localeStore = createLocaleStore(browserStorage);

const serverLocale = () => DEFAULT_LOCALE;

type I18nProviderProps = {
  children: ReactNode;
  /**
   * What every route reads (F21d): the mini-app's shell `{ common, session, states }`, the admin's `{ common, admin }`.
   * Each page adds its own with `WithMessages`. A module-level object: it is memoised on its identity.
   */
  messages: Namespaces;
  /** Tests only: fail on a missing message. Default: use-intl's (`console.error`). */
  onError?: (error: IntlError) => void;
  /** Fix the locale instead of following the store (the admin renders English). */
  locale?: Locale;
  /** Default: the app's `localeStore`. */
  store?: LocaleStore;
};

export function I18nProvider({
  children,
  messages,
  onError,
  locale: fixed,
  store = localeStore,
}: I18nProviderProps) {
  // The exported HTML is in the default (the server snapshot); the cached or chosen locale applies on hydration.
  const followed = useSyncExternalStore(store.subscribe, store.getLocale, serverLocale);
  const locale = fixed ?? followed;

  // Keep <html lang> true to the rendered language for screen readers and font selection.
  useLayoutEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const current = useMemo(() => inLocale(messages, locale), [messages, locale]);

  return (
    <IntlProvider locale={locale} messages={current} timeZone={TIME_ZONE} onError={onError}>
      {children}
    </IntlProvider>
  );
}
