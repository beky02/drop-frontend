// Fairness's "Every bid is on record" rows (F101 plan D6): the 3 latest finished drops of `GET /drops?status=results`'s
// first page (newest first), each with its bid log. A row says only what the board's two forms can say: won (AWARDED,
// FULFILLED, FORFEITED, with the winner's nickname), or cancelled ("all refunded": every entry and bid goes back).
// NO_WINNER (nobody bid), CLOSED (reserved, never produced) and an old POSTPONED are left out. "won by" names the
// winner's current nickname (`winnerHandle`); the bid log it links to shows the one hashed with each bid.
import type { Schemas } from "@drop/api";
import { resultHref } from "../../lib/result-href";

type Summary = Schemas["DropSummary"];

/** How many drops the list shows (the board's 3). */
export const RECENT_ROWS = 3;

const WON: ReadonlySet<Summary["status"]> = new Set(["AWARDED", "FULFILLED", "FORFEITED"]);

interface Base {
  code: string;
  /** The prize's name, as the drop lists show it. */
  name: string;
  /** Its bid log (`resultHref`, F103 repoints it to the Winner page). */
  href: `/${string}`;
}

export type RecentRow =
  | (Base & {
      kind: "won";
      handle: string;
      /** The day it ended, near enough: `DropSummary` has no end time, so its last join moment, else its start. */
      at: string;
    })
  | (Base & { kind: "cancelled" });

/** The rows of the results tab's first page (the query's `select`: the cache keeps the page as served). */
export function recentRowsOf(page: { items: readonly Summary[] }): RecentRow[] {
  return recentRows(page.items);
}

/** The rows, in the list's order: at most {@link RECENT_ROWS}, each with a code to link by. */
export function recentRows(items: readonly Summary[]): RecentRow[] {
  const rows: RecentRow[] = [];
  for (const drop of items) {
    if (rows.length === RECENT_ROWS) break;
    const href = resultHref(drop);
    if (href === null) continue;
    const base = { code: drop.code, name: drop.product.name, href };
    if (drop.status === "CANCELLED") rows.push({ ...base, kind: "cancelled" });
    else if (WON.has(drop.status) && drop.winnerHandle)
      rows.push({
        ...base,
        kind: "won",
        handle: drop.winnerHandle,
        at: drop.deadlineAt ?? drop.startAt,
      });
  }
  return rows;
}
