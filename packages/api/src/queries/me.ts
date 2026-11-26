// The `me` area's reads (`/me…`, F22a's path rule): the user's own profile.
import { queryOptions } from "@tanstack/react-query";
import type { ApiClient } from "../client";
import { unwrap } from "../problem";
import type { QueryPart } from "./keys";

const keys = {
  me: ["me"] as const,
};

/** `me`'s part of `queryKeys` (keys.ts composes it; features read `queryKeys`). */
export const mePart = { keys, spectatorRoots: [] } satisfies QueryPart;

/** `GET /me`: profile, limits, today's spend, preferences (the locale), break status. */
export function meQuery(api: ApiClient) {
  return queryOptions({
    queryKey: keys.me,
    queryFn: ({ signal }) => unwrap(api.GET("/me", { signal })),
  });
}
