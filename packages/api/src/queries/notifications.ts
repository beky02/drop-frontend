// The `notifications` area's reads (`/me/notifications…`, from contract 0.13.x, F22a's path rule): none yet. Its first query goes here, its keys in the part.
import type { QueryPart } from "./keys";

/** `notifications`'s part of `queryKeys` (keys.ts composes it; features read `queryKeys`). */
export const notificationsPart = { keys: {}, spectatorRoots: [] } satisfies QueryPart;
