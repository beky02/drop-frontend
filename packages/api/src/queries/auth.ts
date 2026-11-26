// The `auth` area's reads (`/auth…`, `/handles…`, F22a's path rule): none yet. Its first query goes here, its keys in the part.
import type { QueryPart } from "./keys";

/** `auth`'s part of `queryKeys` (keys.ts composes it; features read `queryKeys`). */
export const authPart = { keys: {}, spectatorRoots: [] } satisfies QueryPart;
