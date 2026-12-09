// One link for "open this finished drop's result and every bid" (F101: Fairness's "Bid log" rows), so the page it opens
// is decided here once. Today that is the public bid log (G5, `/drop/bids/?code=…`); F103 repoints it to the new
// Winner page. By code only, as every drop link (links.ts, F41).
import { dropHref } from "./links";

/** A finished drop's bid log, `/drop/bids/?code=DR-7K2Q9`; `null` without a code (never linked by its id). */
export function resultHref(drop: { code?: string | null }): `/${string}` | null {
  return dropHref("/drop/bids", drop) as `/${string}` | null;
}
