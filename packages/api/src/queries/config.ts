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
 * `/config`'s lifetime: **once per app open** (the PM's cache classes, 5 Dec 2026, F75 architecture review §5; F57b had
 * 5 min). Read at app start (no copy yet), then only on the server's word: a write refused `FLAG_OFF`, or
 * `CONSENT_REQUIRED`, marks it stale (query-client.ts) and its next reader reads it. Never by a screen's mount (the room
 * and the result mount in the same second for every player), never on a return, never on an interval (the owner, 3 Dec:
 * "not like polling … called when it is necessary"). The server's `public, max-age=60` and ETag let the browser's
 * cache answer or revalidate a read; they set no cadence for the app. The cost, named for the PM: a raised `minAppBuild`
 * or a flag switched on reaches an open session at its next app open (a flag switched off is refused at once).
 */
export const CONFIG_STALE_MS = Infinity;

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
