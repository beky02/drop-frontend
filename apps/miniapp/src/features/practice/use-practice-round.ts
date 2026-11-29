// The practice round on the shared ticker (F35): the engine in `packages/practice` has no timer, so this hook moves it
// on to the ticker's time at each render and after each tap. Nothing here reaches the network: the terms come from the
// `/config` answer the app already holds, else the contract's default drop bundled below (offline, or before it
// answers), read once when a round is made so a late answer never changes a round under way.
import { configQuery, type AppConfig } from "@drop/api";
import type { Phase } from "@drop/core-ts";
import { createPracticeRound, type PracticeRound, type PracticeState } from "@drop/practice";
import { useNow } from "@drop/ui";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useCallback, useReducer, useState } from "react";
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

/** `/config`'s default drop if the app already has it (read from the cache: never a request), else the bundled one. */
export function practiceTerms(client: QueryClient): PracticeTerms {
  const drop = client.getQueryData<AppConfig>(configQuery(api).queryKey)?.defaultDrop;
  if (!drop || drop.phases.length === 0 || drop.ladderSantim.length === 0) return FALLBACK_TERMS;
  return { phases: drop.phases, maxBids: drop.ladderSantim.length };
}

/** Where the round starts in the drop's schedule: the Final phase (0:30 resets), so it lasts about a minute. */
export function startOf(phases: readonly Phase[]): number {
  return (phases.find((phase) => phase.kind === "FINAL") ?? phases.at(-1))?.fromS ?? 0;
}

/** A new round's seed and bot count (3–6), at random. */
export const randomSeed = () => Math.floor(Math.random() * 2 ** 31);

function newRound(client: QueryClient, seed: number): PracticeRound {
  const { phases, maxBids } = practiceTerms(client);
  return createPracticeRound({
    phases,
    maxBids,
    startAtS: startOf(phases),
    botCount: 3 + (seed % 4),
    seed,
  });
}

export interface PracticeView {
  state: PracticeState;
  /** The ticker's time (null before the first tick, in the exported HTML). */
  now: number | null;
  maxBids: number;
  botCount: number;
  start: () => void;
  bid: () => void;
  /** A new round (a new seed), started at once. */
  again: () => void;
}

export function usePracticeRound(seed: () => number = randomSeed): PracticeView {
  const client = useQueryClient();
  const [made] = useState(() => {
    const first = seed();
    return { seed: first, round: newRound(client, first) };
  });
  const [current, setCurrent] = useState(made);
  const [, changed] = useReducer((n: number) => n + 1, 0);
  const now = useNow(250);
  const { round } = current;
  // Moving the round on to the tick is idempotent (the same time twice changes nothing), so a render React throws
  // away does no harm.
  if (now !== null) round.advance(now);

  const start = useCallback(() => {
    round.start(Date.now());
    changed();
  }, [round]);
  const bid = useCallback(() => {
    round.bid(Date.now());
    changed();
  }, [round]);
  const again = useCallback(() => {
    const next = seed();
    const fresh = newRound(client, next);
    fresh.start(Date.now());
    setCurrent({ seed: next, round: fresh });
  }, [client, seed]);

  return {
    state: round.state,
    now,
    maxBids: practiceTerms(client).maxBids,
    botCount: 3 + (current.seed % 4),
    start,
    bid,
    again,
  };
}
