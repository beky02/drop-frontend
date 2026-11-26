// The `winners` area's reads (`/winners`, from contract 0.13.x, F22a's path rule): none yet. Its first query goes here, its keys in the part.
import type { QueryPart } from "./keys";

/** `winners`'s part of `queryKeys` (keys.ts composes it; features read `queryKeys`). */
export const winnersPart = { keys: {}, spectatorRoots: [] } satisfies QueryPart;
