// The `wallet` area's reads (`/wallet…`, F22a's path rule).
import { queryOptions } from "@tanstack/react-query";
import type { ApiClient } from "../client";
import { unwrap } from "../problem";
import type { QueryPart } from "./keys";

const keys = {
  wallet: ["wallet"] as const,
};

/** `wallet`'s part of `queryKeys` (keys.ts composes it; features read `queryKeys`). */
export const walletPart = { keys, spectatorRoots: [] } satisfies QueryPart;

/** `GET /wallet`: balance and today's spend (Home's balance chip, F10's wallet). */
export function walletQuery(api: ApiClient) {
  return queryOptions({
    queryKey: keys.wallet,
    queryFn: ({ signal }) => unwrap(api.GET("/wallet", { signal })),
  });
}
