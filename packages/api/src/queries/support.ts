// The `support` area's reads (`/support…`, F22a's path rule): none yet. Its first query goes here, its keys in the part.
import type { QueryPart } from "./keys";

/** `support`'s part of `queryKeys` (keys.ts composes it; features read `queryKeys`). */
export const supportPart = { keys: {}, spectatorRoots: [] } satisfies QueryPart;
