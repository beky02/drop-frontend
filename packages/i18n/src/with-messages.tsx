"use client";

import type { ReactNode } from "react";
import { IntlProvider, useLocale, useMessages } from "use-intl";
import type { Messages } from "./app-config";
import { inLocale, type Namespaces } from "./namespaces";
import type { Locale } from "./provider";

/**
 * Merged messages per parent messages object, then one entry per set of namespace names, kept while it gets the same
 * namespace objects in the same locale. A new `add={{…}}` literal (a client component's re-render, the room's tick
 * above it) gives the same messages object, so the nested provider's value changes only with the parent or the
 * locale. A page's fresh RSC payload (new objects, same names) replaces its entry, so a session's navigations don't
 * pile up copies of each page (F21d review P1/Q2). Exported for its test.
 */
export function createMergeCache() {
  const ids = new WeakMap<object, number>();
  let lastId = 0;
  const idOf = (namespace: object): number => {
    let id = ids.get(namespace);
    if (id === undefined) ids.set(namespace, (id = ++lastId));
    return id;
  };
  const byParent = new WeakMap<
    Messages,
    Map<string, { ids: string; locale: Locale; messages: Messages }>
  >();
  return {
    merge(parent: Messages, add: Namespaces, locale: Locale): Messages {
      const names = Object.keys(add).join(",");
      const objects = Object.values(add).map(idOf).join(",");
      let bySet = byParent.get(parent);
      if (!bySet) byParent.set(parent, (bySet = new Map()));
      const kept = bySet.get(names);
      if (kept?.ids === objects && kept.locale === locale) return kept.messages;
      // A namespace the parent already has is kept, not replaced.
      const messages = { ...inLocale(add, locale), ...parent };
      bySet.set(names, { ids: objects, locale, messages });
      return messages;
    },
    /** How many sets a parent holds. */
    size: (parent: Messages): number => byParent.get(parent)?.size ?? 0,
  };
}

const cache = createMergeCache();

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
    <IntlProvider locale={locale} messages={cache.merge(parent, add, locale)}>
      {children}
    </IntlProvider>
  );
}
