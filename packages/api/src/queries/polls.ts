// The `polls` area's reads (`/polls/…`, contract 0.13.43–0.13.44, F22a's path rule): "You pick the next prize". Empty
// until F81 adds the current poll's read and the vote.
import type { QueryPart } from "./keys";

/** `polls`'s part of `queryKeys` (keys.ts composes it; features read `queryKeys`). */
export const pollsPart = {
  keys: {},
  spectatorRoots: [],
} satisfies QueryPart;
