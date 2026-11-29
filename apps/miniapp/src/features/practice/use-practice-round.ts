// The practice round on the shared ticker (F35): the engine in `packages/practice` has no timer, so this hook moves it
// on to the ticker's time at each render and after each tap. Nothing here reaches the network: the terms come from the
// `/config` answer the app already holds, else the contract's default drop (practice-terms.ts: offline, or before it
// answers), read once when a round is made so a late answer never changes a round under way.
import { createPracticeRound, type PracticeRound, type PracticeState } from "@drop/practice";
import { useNow } from "@drop/ui";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useCallback, useReducer, useState } from "react";
import { practiceTerms, startOf } from "./practice-terms";

/** A new round's seed and bot count (3–6), at random. */
export const randomSeed = () => Math.floor(Math.random() * 2 ** 31);

/** A round on `seed`, with the terms it was made with (a late `/config` answer never changes a round under way). */
interface Made {
  round: PracticeRound;
  maxBids: number;
  botCount: number;
}

function newRound(client: QueryClient, seed: number): Made {
  const { phases, maxBids } = practiceTerms(client);
  const botCount = 3 + (seed % 4);
  const round = createPracticeRound({ phases, maxBids, startAtS: startOf(phases), botCount, seed });
  return { round, maxBids, botCount };
}

export interface PracticeView {
  state: PracticeState;
  /**
   * The time the room's clock reads: the ticker's, or the round's own when a tap is ahead of the last tick (a Start or
   * a bid between two ticks: the clock reads 0:30, never 0:31). Null before the first tick, in the exported HTML.
   */
  now: number | null;
  /** The round's ladder length, as it was made. */
  maxBids: number;
  botCount: number;
  /** A new round on a new seed, started at once. */
  start: () => void;
  bid: () => void;
  /** The same as `start`, from the result. */
  again: () => void;
}

export function usePracticeRound(seed: () => number = randomSeed): PracticeView {
  const client = useQueryClient();
  // The intro shows a round not yet started (its clock and phase only); its seed is drawn at Start, so each round,
  // the first included, gets its own.
  const [current, setCurrent] = useState(() => newRound(client, 0));
  const [, changed] = useReducer((n: number) => n + 1, 0);
  const tick = useNow(250);
  const { round } = current;
  // The engine's time only moves on (an earlier tick than a tap counts as the tap's), so moving it on in a render is
  // safe, and a render React throws away does no harm.
  if (tick !== null) round.advance(tick);
  const at = round.state.atMs;
  const now = tick === null ? null : at === null ? tick : Math.max(tick, at);

  /** A new round on a new seed, started at once (Start practice, and Practice again). */
  const start = useCallback(() => {
    const fresh = newRound(client, seed());
    fresh.round.start(Date.now());
    setCurrent(fresh);
  }, [client, seed]);
  const bid = useCallback(() => {
    round.bid(Date.now());
    changed();
  }, [round]);

  return {
    state: round.state,
    now,
    maxBids: current.maxBids,
    botCount: current.botCount,
    start,
    bid,
    again: start,
  };
}
