// One link for "open this finished drop's result and every bid" (F101), so the page it opens is decided here once: the
// public Winner page (F103, `/winner/?code=…`), for guests and signed-in people alike. Every public result or bid-log
// link goes through it: Winners, Home's winner card and hero slide, All drops' Just ended, the winner notification and
// Fairness. A participant's own result screen (`/drop/result`) keeps its own links. By code only, as every drop link
// (links.ts, F41).
import { dropHref } from "./links";

/** A finished drop's Winner page, `/winner/?code=DR-7K2Q9`; `null` without a code (never linked by its id). */
export function resultHref(drop: { code?: string | null }): `/${string}` | null {
  return dropHref("/winner", drop) as `/${string}` | null;
}
