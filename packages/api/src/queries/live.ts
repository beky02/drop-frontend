// The `live` area's reads (`/live…`, F22a's path rule): none yet. Its first query goes here, its keys in the part.
import type { QueryPart } from "./keys";

/** `live`'s part of `queryKeys` (keys.ts composes it; features read `queryKeys`). */
export const livePart = { keys: {}, spectatorRoots: [] } satisfies QueryPart;
