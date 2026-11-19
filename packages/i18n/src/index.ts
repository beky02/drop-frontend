// @drop/i18n — F01a: provider, locale cache and placeholder strings. F02 seeds the design copy,
// adds useT() and the am/en key check.
export {
  DEFAULT_LOCALE,
  I18nProvider,
  LOCALE_STORAGE_KEY,
  TIME_ZONE,
  readCachedLocale,
  type Locale,
} from "./provider";
export { useTranslations } from "use-intl";
