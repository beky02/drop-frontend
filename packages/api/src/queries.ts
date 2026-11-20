// Query keys and options shared by the features that read the same data (F02b: `/me` for the locale; F04 and F10
// read it too). Keys hold every input; after a write, invalidate the key, never patch the cache.
import { queryOptions } from "@tanstack/react-query";
import type { ApiClient } from "./client";
import { unwrap } from "./problem";

export const queryKeys = {
  me: ["me"] as const,
};

/** `GET /me`: profile, limits, today's spend, preferences (the locale), break status. */
export function meQuery(api: ApiClient) {
  return queryOptions({ queryKey: queryKeys.me, queryFn: () => unwrap(api.GET("/me")) });
}
