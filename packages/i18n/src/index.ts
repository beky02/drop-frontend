// @drop/i18n — the messages (seeded from docs/design/copy in F02b), the locale store and the provider. See README.md.
import type {} from "./app-config";

export type { Messages } from "./app-config";

export { useFormatDate, useFormatEtb, useFormatNumber, useT } from "./format";
export { LOCALES, LOCALE_NAMES } from "./locales";
export {
  DEFAULT_LOCALE,
  I18nProvider,
  LOCALE_STORAGE_KEY,
  TIME_ZONE,
  createLocaleStore,
  localeStore,
  readCachedLocale,
  toAppLocale,
  type Locale,
  type LocaleStore,
  type ServerLocale,
} from "./provider";
export { useLocale, useTranslations } from "use-intl";
