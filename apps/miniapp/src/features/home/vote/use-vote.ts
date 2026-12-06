"use client";

// The vote's reads and its one write (F81; contract 0.13.43–0.13.44). Server state only in TanStack Query (ADR-F11):
// - the current poll: token-less, with Home's lists, its 30 s lifetime; a poll a vote found over is filtered out for the
//   rest of the session (plan D6);
// - the vote: one Idempotency-Key per tap, kept for that option until a definite answer (plan D8), the row locked until
//   the server answers (rule 2); its 201 written into the caches (`writePollVote`: no re-read).
import {
  ApiError,
  currentPollQuery,
  keyedWriteResendDelayMs,
  newIdempotencyKey,
  queryKeys,
  resendAfterWait,
  type CurrentPollAnswer,
  type ErrorCode,
  type IdempotencyKey,
  type Schemas,
} from "@drop/api";
import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useCallback, useRef } from "react";
import { useActingAs, type Acting } from "../../../lib/acting-as";
import { api as appApi, session as appSession } from "../../../lib/api";
import { useSettledSession } from "../../../lib/use-settled-session";
import { openSignIn } from "../../auth/sign-in-url";
import type { HomeDeps } from "../home-data";
import { POLL_VOTE_SCOPE, closePollInCache, postPollVote, writePollVote } from "./poll-writes";

type Poll = Schemas["Poll"];

/**
 * The polls a vote found over (410 `POLL_CLOSED`, or 404: one players never saw), per QueryClient so each app open and
 * each test has its own: the read drops them, so a shared copy that still shows one (up to 30 s) never brings it back.
 */
const closedPolls = new WeakMap<QueryClient, Set<string>>();

function closedIn(client: QueryClient): Set<string> {
  let closed = closedPolls.get(client);
  if (!closed) {
    closed = new Set();
    closedPolls.set(client, closed);
  }
  return closed;
}

/** The current poll, or null (none, or one a vote found over); undefined until read, and on a failed read. */
export function useCurrentPoll({ api = appApi, session = appSession }: HomeDeps) {
  const { settled } = useSettledSession(session);
  const client = useQueryClient();
  const select = useCallback(
    (answer: CurrentPollAnswer) =>
      answer.poll && !closedIn(client).has(answer.poll.id) ? answer.poll : null,
    [client],
  );
  return useQuery({ ...currentPollQuery(api), enabled: settled, select });
}

/** The answers that end the action without an inline error: each has its own place (plan D9, D6, D7). */
const ANSWERED_ELSEWHERE: ReadonlySet<string> = new Set<ErrorCode>([
  "UNAUTHENTICATED",
  "CONSENT_REQUIRED",
  "ALREADY_VOTED",
  "POLL_CLOSED",
  "NOT_FOUND",
]);

/**
 * Answers that end the action (the next tap is a new one, with a new key). A 422, 429, 503 or no answer keeps the key
 * for Try again (the spec; the server stores no error, so a retry is decided again).
 */
const ENDS_THE_ACTION: ReadonlySet<string> = new Set<string>([
  ...ANSWERED_ELSEWHERE,
  "FORBIDDEN" satisfies ErrorCode,
]);

type Variables = { key: IdempotencyKey; pollId: string; optionId: string; as: Acting };

/**
 * Votes in `poll`: `vote(optionId)` on a tap, `retry()` for the inline error's Try again. `pendingOption` is the option
 * being sent (its row shows the spinner; every row is locked); `failed` shows the usual inline error.
 */
export function useVote(poll: Poll, { api = appApi, session = appSession }: HomeDeps) {
  const client = useQueryClient();
  const acting = useActingAs(session);
  /** The tapped option's key, until a definite answer: Try again and a new tap on it send the same one (rule 5). */
  const held = useRef<{ optionId: string; key: IdempotencyKey } | null>(null);
  /** A second tap before the first's answer does nothing (the row is locked, but a render may lag the tap). */
  const sending = useRef(false);
  const mutation = useMutation({
    mutationFn: ({ key, pollId, optionId, as }: Variables) =>
      postPollVote(api, { key, pollId, optionId, middleware: as.middleware }),
    // A short 429 or the busy 503 goes again once with the same key after its Retry-After (F41, as preferences).
    retry: resendAfterWait,
    retryDelay: keyedWriteResendDelayMs,
    scope: POLL_VOTE_SCOPE,
    onSuccess: (answer, { as }) => {
      held.current = null;
      // Awaited: the rows stay locked until both caches hold the answer (review Q4).
      if (as.current()) return writePollVote(client, answer);
    },
    onError: (error, { pollId, as }) => {
      const code = error instanceof ApiError ? error.problem.code : null;
      if (code !== null && ENDS_THE_ACTION.has(code)) held.current = null;
      // An answer that lands after a hand-over is the previous identity's: nothing more for the next one (F04c K6).
      if (!as.current()) return;
      // The sign-in sheet over this page (F79's opener: Back closes it), general, Home after.
      if (code === "UNAUTHENTICATED") openSignIn("general", null);
      else if (code === "ALREADY_VOTED") {
        // Your first vote stands: show it from `/me`, read once only when our copy lacks it (the contract).
        const me = client.getQueryData<Schemas["Me"]>(queryKeys.me);
        if (me?.openPollChoice?.pollId !== pollId) {
          void client.invalidateQueries({ queryKey: queryKeys.me, exact: true });
        }
      } else if (code === "POLL_CLOSED" || code === "NOT_FOUND") {
        closedIn(client).add(pollId);
        closePollInCache(client, pollId);
      }
    },
    onSettled: () => {
      sending.current = false;
    },
  });

  const vote = (optionId: string) => {
    if (sending.current || mutation.isPending) return;
    if (held.current?.optionId !== optionId) held.current = { optionId, key: newIdempotencyKey() };
    sending.current = true;
    mutation.mutate({ key: held.current.key, pollId: poll.id, optionId, as: acting });
  };
  const retry = () => {
    const last = mutation.variables;
    if (last) vote(last.optionId);
  };
  const code = mutation.error instanceof ApiError ? mutation.error.problem.code : null;
  return {
    vote,
    retry,
    pendingOption: mutation.isPending ? (mutation.variables?.optionId ?? null) : null,
    failed: mutation.isError && !(code !== null && ANSWERED_ELSEWHERE.has(code)),
  };
}
