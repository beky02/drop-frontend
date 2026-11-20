// Typed copy: use-intl checks every key against the English messages and `useLocale()` returns a `Locale`.
// Imported for its types by index.ts, so every app that imports @drop/i18n gets the same checks.
import type en from "./messages/en.json";
import type { Locale } from "./provider";

declare module "use-intl" {
  interface AppConfig {
    Locale: Locale;
    Messages: typeof en;
  }
}
