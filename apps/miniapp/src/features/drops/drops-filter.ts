// The two loaded lists' shared helpers (F26b; the Drops tab's own rules moved to week.ts in F92): whether a drop runs,
// and the two lists as one. Home, Me and Wallet read them too.
import type { Schemas } from "@drop/api";

type Drop = Schemas["DropSummary"];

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
