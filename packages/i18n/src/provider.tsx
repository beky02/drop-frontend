"use client";

import { useLayoutEffect, useSyncExternalStore, type ReactNode } from "react";
import { IntlProvider } from "use-intl";
import am from "./messages/am.json";
import en from "./messages/en.json";

/** The languages with messages. */
export type Locale = "am" | "en";

/** The contract's `Preferences.locale`. */
export type ServerLocale = "am" | "en" | "om";

/** Amharic first (CLAUDE.md rule 8). */
export const DEFAULT_LOCALE: Locale = "am";

/**
 * Where the last locale is cached for the first paint, before `/me` answers (ADR-F05). It holds the locale and
 * nothing else from `/me` (F02a security review). The only `localStorage` key in the apps (lint).
 */
export const LOCALE_STORAGE_KEY = "drop.locale";

/** Drops run on Addis Ababa time. */
export const TIME_ZONE = "Africa/Addis_Ababa";

const MESSAGES = { am, en } as const;

/** The server's locale as one with messages: Afaan Oromo reads Amharic until it has its own (F02b plan). */
export function toAppLocale(locale: ServerLocale): Locale {
  return locale === "en" ? "en" : "am";
}

type ReadStorage = Pick<Storage, "getItem">;
type ReadWriteStorage = Pick<Storage, "getItem" | "setItem">;

/**
 * The cached locale, or the default. Storage can be missing or throw (private mode, blocked site data, the
 * WebView's policies), so any failure falls back to Amharic.
 */
export function readCachedLocale(getStorage: () => ReadStorage | undefined): Locale {
  try {
    const value = getStorage()?.getItem(LOCALE_STORAGE_KEY);
    return value === "am" || value === "en" ? value : DEFAULT_LOCALE;
  } catch {
    return DEFAULT_LOCALE;
  }
}

export interface LocaleStore {
  /** The current locale: the last one set, else the cache, else Amharic. */
  getLocale(): Locale;
  /** Switch the screen and cache the choice for the next first paint. */
  setLocale(locale: Locale): void;
  subscribe(listener: () => void): () => void;
}

/** A locale the app sets (from `/me`, a `PATCH /me/preferences` answer) and the provider follows. */
export function createLocaleStore(getStorage: () => ReadWriteStorage | undefined): LocaleStore {
  let current: Locale | null = null;
  const listeners = new Set<() => void>();
  return {
    getLocale: () => (current ??= readCachedLocale(getStorage)),
    setLocale(locale) {
      const changed = (current ?? readCachedLocale(getStorage)) !== locale;
      current = locale;
      try {
        getStorage()?.setItem(LOCALE_STORAGE_KEY, locale);
      } catch {
        // Blocked storage: the screen still switches; the next first paint is Amharic until /me answers.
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

/** The app's one locale store (the mini-app's session and settings set it). */
export const localeStore = createLocaleStore(browserStorage);

/** Sets the app's locale: the screen follows, and the choice is cached for the next first paint. */
export const setLocale = (locale: Locale) => localeStore.setLocale(locale);
export const getLocale = () => localeStore.getLocale();

const serverLocale = () => DEFAULT_LOCALE;

type I18nProviderProps = {
  children: ReactNode;
  /** Fix the locale instead of following the store (the admin renders English). */
  locale?: Locale;
  /** Default: the app's `localeStore`. */
  store?: LocaleStore;
};

export function I18nProvider({ children, locale: fixed, store = localeStore }: I18nProviderProps) {
  // The exported HTML is Amharic (the server snapshot); the cached or chosen locale applies on hydration.
  const followed = useSyncExternalStore(store.subscribe, store.getLocale, serverLocale);
  const locale = fixed ?? followed;

  // Keep <html lang> true to the rendered language for screen readers and font selection.
  useLayoutEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  return (
    <IntlProvider locale={locale} messages={MESSAGES[locale]} timeZone={TIME_ZONE}>
      {children}
    </IntlProvider>
  );
}
