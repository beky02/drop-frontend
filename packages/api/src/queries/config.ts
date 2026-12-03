// The `config` area's reads (`/config`, from contract 0.13.1, F22a's path rule): the app's remote config (F25).
import { queryOptions } from "@tanstack/react-query";
import { asSpectator, type ApiClient } from "../client";
import { unwrap } from "../problem";
import type { components } from "../schema";
import type { QueryPart } from "./keys";

export type AppConfig = components["schemas"]["Config"];

const keys = {
  /** `GET /config`: public, the same for everyone (its Authorization header is ignored), so `signedIn: false`. */
  config: ["config", "app", false] as const,
};

/** `config`'s part of `queryKeys` (keys.ts composes it; features read `queryKeys`). Public: kept across identities. */
export const configPart = { keys, spectatorRoots: ["config"] } satisfies QueryPart;

/**
 * `/config`'s lifetime (the owner, 3 Dec 2026: "not like polling… called when it is necessary, but every 5 minutes
 * ok"): read at app start, then by a screen that needs it once the copy is 5 minutes old, never on a return to the app
 * by itself and never on an interval. The server's `max-age=60` is shorter: a flag switched shows within 5 minutes,
 * and a write a flag turns off is refused (`FLAG_OFF`), which marks the copy stale (F57b).
 */
export const CONFIG_STALE_MS = 5 * 60_000;

/**
 * `GET /config` (0.13.1): flags, money, consent, the rules the forms check, the default drop and `minAppBuild`. Sent
 * without a token (`asSpectator`): public, so one answer serves every user. The caller falls back to its bundled copy
 * while it loads or when it fails (F25 `useConfig`).
 */
export function configQuery(api: ApiClient) {
  return queryOptions({
    queryKey: keys.config,
    staleTime: CONFIG_STALE_MS,
    refetchOnWindowFocus: false,
    queryFn: ({ signal }): Promise<AppConfig> =>
      unwrap(api.GET("/config", { signal, middleware: [asSpectator] })),
  });
}
