"use client";

import type { ReactNode } from "react";
import { IntlProvider, useLocale, useMessages } from "use-intl";
import type { Messages } from "./app-config";
import { inLocale, type Namespaces } from "./namespaces";
import type { Locale } from "./provider";

/** Each namespace object's identity, as a number for the cache key. */
const ids = new WeakMap<object, number>();
let lastId = 0;
function idOf(namespace: object): number {
  let id = ids.get(namespace);
  if (id === undefined) ids.set(namespace, (id = ++lastId));
  return id;
}

/**
 * The merged messages per parent messages object (one per locale: the root's is memoised on it), then per `ns:id,…`:
 * the same namespace objects give the same messages object, so the nested provider's value changes only with the
 * parent (the locale), never with a new `add={{…}}` literal (a client component's re-render, the room's tick above it).
 */
const merged = new WeakMap<Messages, Map<string, Messages>>();

function mergeOnce(parent: Messages, add: Namespaces, locale: Locale): Messages {
  const key = Object.entries(add)
    .map(([ns, messages]) => `${ns}:${idOf(messages)}`)
    .join(",");
  let byKey = merged.get(parent);
  if (!byKey) merged.set(parent, (byKey = new Map()));
  let messages = byKey.get(key);
  if (!messages) {
    // A namespace the parent already has is kept, not replaced.
    messages = { ...inLocale(add, locale), ...parent };
    byKey.set(key, messages);
  }
  return messages;
}

type WithMessagesProps = {
  /** The namespaces this page reads beyond its parent's: `{ live, detail }` from `@drop/i18n/messages/<ns>`. */
  add: Namespaces;
  children: ReactNode;
};

/**
 * A page's own copy (F21d): merges the namespaces it is given into the nearest provider's messages for the current
 * locale. The root loads only what its shell reads on every route; each page adds the rest. A nested use-intl
 * provider: it takes the parent's locale, time zone and error handling.
 */
export function WithMessages({ add, children }: WithMessagesProps) {
  const locale = useLocale();
  const parent = useMessages();
  return (
    <IntlProvider locale={locale} messages={mergeOnce(parent, add, locale)}>
      {children}
    </IntlProvider>
  );
}
