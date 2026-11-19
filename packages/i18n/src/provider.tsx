"use client";

import { useLayoutEffect, useSyncExternalStore, type ReactNode } from "react";
import { IntlProvider } from "use-intl";
import am from "./messages/am.json";
import en from "./messages/en.json";

export type Locale = "am" | "en";

/** Amharic first (CLAUDE.md rule 8). */
export const DEFAULT_LOCALE: Locale = "am";

/** Where the last chosen locale is cached until F02 reads it from `/me` preferences (ADR-F05). */
export const LOCALE_STORAGE_KEY = "drop.locale";

/** Drops run on Addis Ababa time. */
export const TIME_ZONE = "Africa/Addis_Ababa";

const MESSAGES = { am, en } as const;

/**
 * The cached locale, or the default. Storage can be missing or throw (private mode, blocked site
 * data, the WebView's policies), so any failure falls back to Amharic.
 */
export function readCachedLocale(getStorage: () => Pick<Storage, "getItem"> | undefined): Locale {
  try {
    const value = getStorage()?.getItem(LOCALE_STORAGE_KEY);
    return value === "am" || value === "en" ? value : DEFAULT_LOCALE;
  } catch {
    return DEFAULT_LOCALE;
  }
}

// The cache isn't watched: the locale changes on reload (F02 replaces this with the /me preference).
const subscribe = () => () => {};
const browserLocale = () => readCachedLocale(() => window.localStorage);
const serverLocale = () => DEFAULT_LOCALE;

type I18nProviderProps = {
  children: ReactNode;
  /** Fix the locale instead of reading the cache (the admin renders English). */
  locale?: Locale;
};

export function I18nProvider({ children, locale: fixed }: I18nProviderProps) {
  const cached = useSyncExternalStore(subscribe, browserLocale, serverLocale);
  const locale = fixed ?? cached;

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
