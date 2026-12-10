// The practice round's terms (F35): `/config`'s default drop if the app already holds the answer (read from the cache:
// never a request), else the contract's default drop bundled here (offline, or before `/config` answers).
import { configQuery, type AppConfig } from "@drop/api";
import type { Phase } from "@drop/core-ts";
import { useQuery, type QueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";

export interface PracticeTerms {
  phases: readonly Phase[];
  /** Bids each player may make: the ladder's length. */
  maxBids: number;
}

/** The contract's default drop (`GET /config` `defaultDrop`: five phases, a ladder of 10), for when the app has none. */
export const FALLBACK_TERMS: PracticeTerms = {
  phases: [
    { fromS: 0, resetS: 300, kind: "WARMUP" },
    { fromS: 1200, resetS: 180, kind: "HEATING" },
    { fromS: 2100, resetS: 60, kind: "HOT" },
    { fromS: 2700, resetS: 30, kind: "FINAL" },
    { fromS: 3600, resetS: 10, kind: "LAST" },
  ],
  maxBids: 10,
};

/** A round's terms from a default drop: its own when whole (phases and a ladder), else the bundled ones. */
export function roundTerms(drop: AppConfig["defaultDrop"] | null | undefined): PracticeTerms {
  if (!drop || drop.phases.length === 0 || drop.ladderSantim.length === 0) return FALLBACK_TERMS;
  return { phases: drop.phases, maxBids: drop.ladderSantim.length };
}

/** `/config`'s default drop if the app already has it (read from the cache: never a request), else the bundled one. */
export function practiceTerms(client: QueryClient): PracticeTerms {
  return roundTerms(client.getQueryData<AppConfig>(configQuery(api).queryKey)?.defaultDrop);
}

/**
 * Where the round starts in the drop's schedule: the Final phase (0:30 resets), so it lasts about a minute. By `kind`,
 * which the contract requires on every `defaultDrop` phase; the last phase if none is Final.
 */
export function startOf(phases: readonly Phase[]): number {
  return (phases.find((phase) => phase.kind === "FINAL") ?? phases.at(-1))?.fromS ?? 0;
}

/**
 * `/config`'s default drop as the app already holds it (the owner, 29 Nov 2026; the story's phases since F110 dropped
 * the practice result's rows): the observer is disabled, so it never asks; else null. Amounts never come from the
 * bundled terms above.
 */
export function useHeldDefaultDrop(): AppConfig["defaultDrop"] | null {
  const { data } = useQuery({
    ...configQuery(api),
    select: (config): AppConfig["defaultDrop"] => config.defaultDrop,
    enabled: false,
  });
  return data ?? null;
}
