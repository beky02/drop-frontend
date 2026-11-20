// @drop/i18n — the messages (seeded from docs/design/copy in F02b), the locale store and the provider. See README.md.
import type {} from "./app-config";

export { useFormatEtb, useT } from "./format";
export {
  DEFAULT_LOCALE,
  I18nProvider,
  LOCALE_STORAGE_KEY,
  TIME_ZONE,
  createLocaleStore,
  getLocale,
  localeStore,
  readCachedLocale,
  setLocale,
  toAppLocale,
  type Locale,
  type LocaleStore,
  type ServerLocale,
} from "./provider";
export { useTranslations } from "use-intl";
