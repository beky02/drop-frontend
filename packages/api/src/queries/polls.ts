// The `polls` area's reads and its write (`/polls/…`, contract 0.13.43–0.13.44, F22a's path rule; F81): "You pick the
// next prize". The current poll is public and shared (read without a token, 30 s); the vote is the player's own, one
// per poll, and its answer is written into the caches instead of reading them again.
import { queryOptions, type QueryClient } from "@tanstack/react-query";
import type { Middleware } from "openapi-fetch";
import { asSpectator, type ApiClient } from "../client";
import { idempotencyHeader, type IdempotencyKey } from "../idempotency";
import { unwrap } from "../problem";
import type { components } from "../schema";
import type { QueryPart } from "./keys";
import { mePart } from "./me";

type S = components["schemas"];

const keys = {
  /** `GET /polls/current`: public, read without a token, so `false` like a spectator's (B34a). */
  currentPoll: ["poll", "current", false] as const,
};

/**
 * The current poll's lifetime: the server's shared 30 s (`s-maxage=30`, 0.13.43). Read with Home's lists (no socket
 * event); a vote's answer is written over it, never read again.
 */
export const POLL_STALE_MS = 30_000;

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

/** One mutation scope for the vote: one at a time, so a second tap never races the first. */
export const POLL_VOTE_SCOPE = { id: "poll-vote" } as const;

/**
 * `POST /polls/{pollId}/votes` (B34b): one `Idempotency-Key` per tap, reused on its retries (the same key with another
 * option or on another poll is 422). The answer, `{poll, choice}`, is the caller's to write (`writePollVote`).
 */
export function postPollVote(
  api: ApiClient,
  {
    key,
    pollId,
    optionId,
    middleware,
  }: { key: IdempotencyKey; pollId: string; optionId: string; middleware?: Middleware[] },
) {
  return unwrap(
    api.POST("/polls/{pollId}/votes", {
      params: { path: { pollId }, header: idempotencyHeader(key) },
      body: { optionId },
      ...(middleware ? { middleware } : {}),
    }),
  );
}

/**
 * A vote's 201 written into the caches (the contract: no re-read of the poll or of `GET /me`): its `poll` over the
 * current poll (your own answer, the totals with your vote counted), and its `choice` into `Me.openPollChoice`. `/me`
 * keeps its age and any mark another write left on it, as a preferences answer does (`writeSavedPreferences`). Only the
 * voting identity's answer: the caller checks that it is still the one on screen.
 */
export async function writePollVote(
  queryClient: QueryClient,
  answer: { poll: S["Poll"]; choice: S["PollChoice"] },
) {
  queryClient.setQueryData<{ poll: S["Poll"] | null }>(keys.currentPoll, { poll: answer.poll });
  const meKey = mePart.keys.me;
  const before = queryClient.getQueryState(meKey);
  const marked = before?.isInvalidated ?? false;
  const reading = before?.fetchStatus === "fetching";
  await queryClient.cancelQueries({ queryKey: meKey, exact: true });
  const held = queryClient.getQueryState(meKey);
  queryClient.setQueryData<S["Me"]>(
    meKey,
    (me) => me && { ...me, openPollChoice: answer.choice },
    held?.dataUpdatedAt ? { updatedAt: held.dataUpdatedAt } : undefined,
  );
  if (marked || reading) {
    void queryClient.invalidateQueries({
      queryKey: meKey,
      exact: true,
      refetchType: reading ? "active" : "none",
    });
  }
}

/**
 * A vote answered 410 `POLL_CLOSED` (or 404): that poll is over, so `{poll: null}` goes over the current poll while it
 * shows that poll (the contract: hide its section at once, even while a shared copy still shows it). The write's fresh
 * lifetime keeps the next read 30 s away; the next poll comes with it.
 */
export function closePollInCache(queryClient: QueryClient, pollId: string) {
  const shown = queryClient.getQueryData<{ poll: S["Poll"] | null }>(keys.currentPoll);
  if (shown?.poll?.id === pollId) {
    queryClient.setQueryData<{ poll: S["Poll"] | null }>(keys.currentPoll, { poll: null });
  }
}
