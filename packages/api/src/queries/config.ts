// The `config` area's reads (`/config`, from contract 0.13.1, F22a's path rule): the app's remote config (F25).
import { queryOptions } from "@tanstack/react-query";
import { asSpectator, type ApiClient } from "../client";
import { readOnMountWhenMarked } from "../query-client";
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
 * `/config`'s lifetime (F75b: 30 min; F57b had 5). It rarely changes, and a screen's mount is the wrong moment to read it:
 * the room and the result mount in the same second for every player. So it is read at app start (no copy yet), on the
 * server's word (a write refused `FLAG_OFF`, or `CONSENT_REQUIRED`, marks it stale: query-client.ts), and on a return to
 * the app (the return rule, 30 s away) once this old; never by a mount alone, never on an interval. The server's
 * `max-age=60` is for shared caches: a flag switched off is caught by `FLAG_OFF` at once, consent by `CONSENT_REQUIRED`,
 * and `minAppBuild` moves with a deploy.
 */
export const CONFIG_STALE_MS = 30 * 60_000;

/**
 * `GET /config` (0.13.1): flags, money, consent, the rules the forms check, the default drop and `minAppBuild`. Sent
 * without a token (`asSpectator`): public, so one answer serves every user. The caller falls back to its bundled copy
 * while it loads or when it fails (F25 `useConfig`).
 */
export function configQuery(api: ApiClient) {
  return queryOptions({
    queryKey: keys.config,
    staleTime: CONFIG_STALE_MS,
    refetchOnMount: readOnMountWhenMarked,
    refetchOnWindowFocus: true,
    queryFn: ({ signal }): Promise<AppConfig> =>
      unwrap(api.GET("/config", { signal, middleware: [asSpectator] })),
  });
}
