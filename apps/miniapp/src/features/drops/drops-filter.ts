// The Drops tab's filter (F26b AC8; the board's chips): pure functions over the loaded live and upcoming lists. Counts
// over every loaded drop, the one order the board has (running first, then the soonest start), and "Today" as
// Addis Ababa's calendar day by the server's clock (the caller passes `serverNowMs`: core-ts's `serverNowMs` with the
// offset a followed drop's pong gave, phone time before any; `null` before the first tick, when nothing is today).
import type { Schemas } from "@drop/api";
import { TIME_ZONE } from "@drop/i18n";

type Drop = Schemas["DropSummary"];
type Category = Schemas["ProductCategory"];

/** The categories with chip copy in both languages (the board: Phones, TVs); the others wait for theirs (plan D3). */
export const LABELLED_CATEGORIES = ["PHONE", "TV"] as const satisfies readonly Category[];
type LabelledCategory = (typeof LABELLED_CATEGORIES)[number];

export type DropsFilter = "all" | "live" | "joined" | "today" | `category:${LabelledCategory}`;

const addisDay = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Whether `iso` falls on today's calendar day in Addis Ababa, `serverNowMs` being the server's now. */
export function isTodayInAddis(iso: string, serverNowMs: number): boolean {
  return addisDay.format(Date.parse(iso)) === addisDay.format(serverNowMs);
}

export const isRunning = (drop: Pick<Drop, "status">) =>
  drop.status === "LIVE" || drop.status === "PAUSED";

/**
 * The two lists as one, each drop once: the lists are separate queries, so a drop that just started can be in a fresh
 * live list and a cached upcoming one; the live list's copy wins (review Q8).
 */
export function merged(live: readonly Drop[], upcoming: readonly Drop[]): Drop[] {
  const ids = new Set(live.map((drop) => drop.id));
  return [...live, ...upcoming.filter((drop) => !ids.has(drop.id))];
}

/** Running first, then the soonest start: the board's one sort. */
export function ordered(live: readonly Drop[], upcoming: readonly Drop[]): Drop[] {
  return merged(live, upcoming).sort(
    (a, b) =>
      Number(isRunning(b)) - Number(isRunning(a)) || Date.parse(a.startAt) - Date.parse(b.startAt),
  );
}

/** Whether `drop` belongs under `filter`; with no time yet (`null`), nothing is today. */
export function matches(drop: Drop, filter: DropsFilter, serverNowMs: number | null): boolean {
  switch (filter) {
    case "all":
      return true;
    case "live":
      return isRunning(drop);
    case "joined":
      return drop.isRegistered === true;
    case "today":
      return serverNowMs !== null && isTodayInAddis(drop.startAt, serverNowMs);
    default:
      return drop.product.category === filter.slice("category:".length);
  }
}

/**
 * The chips and their counts: All, Live now, Joined (only with a session: `isRegistered` comes with one), Today, then
 * one per labelled category present, in the board's order.
 */
export function filterOptions(
  live: readonly Drop[],
  upcoming: readonly Drop[],
  { signedIn, serverNowMs }: { signedIn: boolean; serverNowMs: number | null },
): { value: DropsFilter; count: number }[] {
  const drops = merged(live, upcoming);
  const count = (filter: DropsFilter) =>
    drops.filter((drop) => matches(drop, filter, serverNowMs)).length;
  const base: DropsFilter[] = ["all", "live", ...(signedIn ? (["joined"] as const) : []), "today"];
  const categories = LABELLED_CATEGORIES.filter((category) =>
    drops.some((drop) => drop.product.category === category),
  ).map((category) => `category:${category}` as const);
  return [...base, ...categories].map((value) => ({ value, count: count(value) }));
}
