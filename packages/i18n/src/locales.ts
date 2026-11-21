import type { Locale } from "./provider";

/** The languages with messages, Amharic first (CLAUDE.md rule 8). */
export const LOCALES = ["am", "en"] as const satisfies readonly Locale[];

/**
 * Each language's own name (an autonym), written the same in every locale: a language switch shows "አማ" and "EN"
 * whatever the screen's language is, and each name is read in its own language (`lang={locale}`). They are not
 * messages: the key check requires Amharic in every Amharic message, and nobody translates "English" on a switch.
 */
export const LOCALE_NAMES: Record<Locale, { short: string; name: string }> = {
  am: { short: "አማ", name: "አማርኛ" },
  en: { short: "EN", name: "English" },
};
