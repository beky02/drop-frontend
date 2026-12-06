// The `polls` area's reads (`/polls/…`, contract 0.13.43–0.13.44, F22a's path rule; F81): "You pick the next prize".
// The current poll is public and shared (read without a token, 30 s). The vote and its cache writes are the Home's own
// (apps/miniapp features/home/vote/), in its lazy chunk: code here lands in every route's first load (the 290 kB gate).
import { queryOptions } from "@tanstack/react-query";
import { asSpectator, type ApiClient } from "../client";
import { unwrap } from "../problem";
import type { paths } from "../schema";
import type { QueryPart } from "./keys";

const keys = {
  /** `GET /polls/current`: public, read without a token, so `false` like a spectator's (B34a). */
  currentPoll: ["poll", "current", false] as const,
};

/**
 * The current poll's lifetime: the server's shared 30 s (`s-maxage=30`, 0.13.43). Read with Home's lists (no socket
 * event); a vote's answer is written over it, never read again.
 */
export const POLL_STALE_MS = 30_000;

/** `GET /polls/current`'s answer, `{poll}` (null when none is current): the type a cache write under its key takes. */
export type CurrentPollAnswer =
  paths["/polls/current"]["get"]["responses"][200]["content"]["application/json"];

/** `polls`'s part of `queryKeys` (keys.ts composes it; features read `queryKeys`). The poll is public: totals only. */
export const pollsPart = {
  keys,
  spectatorRoots: ["poll"],
} satisfies QueryPart;

/** The current poll (`GET /polls/current`, B34a), or `{poll: null}`. Public: never sends a token. */
export function currentPollQuery(api: ApiClient) {
  return queryOptions({
    queryKey: keys.currentPoll,
    staleTime: POLL_STALE_MS,
    queryFn: ({ signal }) =>
      unwrap(api.GET("/polls/current", { middleware: [asSpectator], signal })),
  });
}
