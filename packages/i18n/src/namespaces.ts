// Namespaces as each folder exports them (`@drop/i18n/messages/<ns>`: `messages = { en, am }`), keyed by namespace:
// what the root I18nProvider and each page's WithMessages are given (F21d).
import type { Messages } from "./app-config";
import type { Locale } from "./provider";

/** Some namespaces, each in both languages: `{ live, detail }` from `@drop/i18n/messages/live` and `…/detail`. */
export type Namespaces = { [K in keyof Messages]?: Record<Locale, Messages[K]> };

/** One locale's messages from some namespaces. Typed as every namespace: the ones left out are missing messages. */
export function inLocale(namespaces: Namespaces, locale: Locale): Messages {
  const picked: Record<string, unknown> = {};
  for (const [ns, messages] of Object.entries(namespaces)) picked[ns] = messages[locale];
  return picked as Messages;
}
