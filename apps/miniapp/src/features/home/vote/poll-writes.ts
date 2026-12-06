// The vote's write and what its answers write into the caches (F81; contract 0.13.44). Home's own, in the vote's lazy
// chunk: in `@drop/api` it would land in every route's first load (the 290 kB gate).
import {
  idempotencyHeader,
  queryKeys,
  unwrap,
  writeIntoMe,
  type ApiClient,
  type IdempotencyKey,
  type Schemas,
} from "@drop/api";
import type { QueryClient } from "@tanstack/react-query";
import type { Acting } from "../../../lib/acting-as";

type CurrentPoll = { poll: Schemas["Poll"] | null };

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
  }: { key: IdempotencyKey; pollId: string; optionId: string; middleware?: Acting["middleware"] },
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
 * current poll (your own answer, the totals with your vote counted), and its `choice` into `Me.openPollChoice`
 * (`writeIntoMe`: `/me` keeps its age and marks). Only the voting identity's answer: the caller checks it.
 */
export function writePollVote(
  queryClient: QueryClient,
  answer: { poll: Schemas["Poll"]; choice: Schemas["PollChoice"] },
) {
  queryClient.setQueryData<CurrentPoll>(queryKeys.currentPoll, { poll: answer.poll });
  return writeIntoMe(queryClient, (me) => ({ ...me, openPollChoice: answer.choice }));
}

/**
 * A vote answered 410 `POLL_CLOSED` (or 404): that poll is over, so `{poll: null}` goes over the current poll while it
 * shows that poll (the contract: hide its section at once, even while a shared copy still shows it). The write's fresh
 * lifetime keeps the next read 30 s away; the next poll comes with it.
 */
export function closePollInCache(queryClient: QueryClient, pollId: string) {
  if (queryClient.getQueryData<CurrentPoll>(queryKeys.currentPoll)?.poll?.id === pollId) {
    queryClient.setQueryData<CurrentPoll>(queryKeys.currentPoll, { poll: null });
  }
}
