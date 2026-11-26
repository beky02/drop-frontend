// What the shell reads on every route (F21d): the root I18nProvider's namespaces. `common` (the nav, buttons' busy
// label, generic copy), `states` (G1–G7, the generic error) and `session` (SessionGate's failed sign-in). Each page adds
// its own with `<WithMessages add={PAGE_MESSAGES.<page>}>` (./page-messages.ts).
import type { Namespaces } from "@drop/i18n";
import { messages as common } from "@drop/i18n/messages/common";
import { messages as session } from "@drop/i18n/messages/session";
import { messages as states } from "@drop/i18n/messages/states";

export const ROOT_MESSAGES = { common, session, states } satisfies Namespaces;
