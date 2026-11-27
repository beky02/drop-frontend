// The languages the sheet lists, each named in its own script (as `LOCALE_NAMES` for the two the app speaks): names,
// not copy, so they are the same in both languages and aren't translated. The three coming soon are copied from the
// board (V2MeLanguage).
import { LOCALE_NAMES } from "@drop/i18n";

export const LANGUAGE_NAMES = {
  am: LOCALE_NAMES.am,
  en: LOCALE_NAMES.en,
  om: "Afaan Oromoo",
  ti: "ትግርኛ",
  so: "Soomaali",
} as const;
