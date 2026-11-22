import type { Locale } from "./provider";

/** The languages with messages, in a language switch's order. Which one is the default: `DEFAULT_LOCALE`. */
export const LOCALES = ["am", "en"] as const satisfies readonly Locale[];

/**
 * Each language's own name (an autonym), written the same in every locale: a language switch shows "አማርኛ" and
 * "English" whatever the screen's language is, and each name is read in its own language (`lang={locale}`). Full names,
 * not "አማ"/"EN": the visible text is also the button's name (WCAG 2.5.3), and a first-time user may read only one of
 * the two scripts. They are not messages: the key check requires Amharic in every Amharic message, and nobody
 * translates "English" on a switch.
 */
export const LOCALE_NAMES: Record<Locale, string> = {
  am: "አማርኛ",
  en: "English",
};
