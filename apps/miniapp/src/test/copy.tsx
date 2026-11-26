// Test helpers (never imported by app code): the copy a screen test mounts, as the app loads it (F21d). A page's own
// set means the root's namespaces in the provider and the page's in a `WithMessages` around the route, with a missing
// message thrown, so a namespace the page's `PAGE_MESSAGES` set leaves out fails the test in whichever state reads it.
// `"all"` is every namespace, for a mount that isn't one page (a router over several screens, a sheet on its own).
import { WithMessages, type Namespaces } from "@drop/i18n";
import { ALL_NAMESPACES, throwOnMissing } from "@drop/i18n/testing";
import type { ReactNode } from "react";
import { ROOT_MESSAGES } from "../lib/root-messages";

/** A page's `PAGE_MESSAGES` set, or every namespace. */
export type TestCopy = Namespaces | "all";

/** The root `I18nProvider`'s `messages` and `onError` for a mount. */
export const rootCopy = (copy: TestCopy) =>
  copy === "all"
    ? { messages: ALL_NAMESPACES }
    : { messages: ROOT_MESSAGES, onError: throwOnMissing };

/** Around the route, inside the session gate (where the app's `page.tsx` puts it). */
export function PageCopy({ copy, children }: { copy: TestCopy; children: ReactNode }) {
  return copy === "all" ? children : <WithMessages add={copy}>{children}</WithMessages>;
}
