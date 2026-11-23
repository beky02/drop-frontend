"use client";

// The bid (F06b plan B1–B8, B11): one tap, one key, the server's answer. The mutation lives in the app's QueryClient
// (its mutation cache), above the room: Back, a hand-over or the navigation to the result remount the room, and the
// next one finds the same bid still in flight, its answer and its toast.
import {
  ApiError,
  RATE_LIMIT_MAX_WAIT_S,
  idempotencyHeader,
  newIdempotencyKey,
  queryKeys,
  rateLimitDelayMs,
  shouldRetryMutation,
  shouldRetryRateLimited,
  toProblem,
  unwrap,
  type ApiClient,
  type IdempotencyKey,
  type Schemas,
} from "@drop/api";
import { haptic } from "@drop/ui";
import {
  useMutation,
  useMutationState,
  useQueryClient,
  type MutationState,
} from "@tanstack/react-query";
import { useCallback, useEffect, useState } from "react";
import { useActingAs, type Acting } from "../../lib/acting-as";
import { knownOwner } from "../../lib/owner";
import type { Session } from "../../lib/session";
import { bidAnswerOf, type BidAnswer } from "./bid-answer";

/** A resend leaves only this soon after its tap (B3): later, TanStack's resume after a hidden page doesn't send it. */
export const BID_RESEND_WINDOW_MS = 15_000;
/** How long an answer's toast shows (B7). */
export const BID_TOAST_MS = 4_000;
/** After a 201, the longest the button waits for the user's state to count the bid (B6). */
export const BID_SETTLE_MS = 3_000;

export const bidMutationKey = (dropId: string) => ["bid", dropId] as const;

export interface BidVariables {
  /** Made at the tap (B1); the mutation's own resend is the only other request that sends it (B2). */
  key: IdempotencyKey;
  /** The bid number the button showed with its fee, from the same user state (F06a D1). */
  expectedBidNumber: number;
  useFreeToken: boolean;
  /** Whose tap it was: every send is that identity's, or isn't sent (F04c K1). */
  as: Acting;
  /** `Me.userId` at the tap, if `/me` had answered: the lock and the answer stay this user's after a hand-over. */
  owner: string | null;
  tappedAt: number;
  /** Set when one of this tap's sends left and got no answer: a later refusal doesn't say it didn't bid (B4). */
  attempts: { unanswered: boolean };
}

export interface BidResult {
  accepted: Schemas["BidAccepted"];
  /** When the answer came: its toast runs from here, in whichever room shows it (B7). */
  answeredAt: number;
}

/** A bid's failure as an `ApiError` (screens and retries read `.problem`), with when it came (B7). */
export class BidFailure extends ApiError {
  readonly answeredAt: number;
  constructor(cause: unknown, answeredAt: number) {
    super(toProblem(cause), { cause });
    this.name = "BidFailure";
    this.answeredAt = answeredAt;
  }
}

/** The contract's busy 503 (`INTERNAL` with `Retry-After`): nothing was changed, the same key may go again. */
function busyDelayMs(error: unknown): number | null {
  if (!(error instanceof ApiError) || error.problem.code !== "UNKNOWN") return null;
  const seconds = error.problem.retryAfterS;
  return seconds !== undefined && seconds <= RATE_LIMIT_MAX_WAIT_S ? seconds * 1000 : null;
}

/** At most one resend per tap, with its key: after no answer, a short 429 or the busy 503 (B2). */
const retryBid = (failures: number, error: unknown) =>
  shouldRetryMutation(failures, error) ||
  shouldRetryRateLimited(failures, error) ||
  (failures < 1 && busyDelayMs(error) !== null);

type BidState = MutationState<BidResult, BidFailure, BidVariables>;

/** The last answer to one of this user's bids in the drop. */
export interface LastBid {
  answer: BidAnswer;
  answeredAt: number;
}

const TOASTS = new Set<BidAnswer["kind"]>([
  "placed",
  "tooLate",
  "feeChanged",
  "flagOff",
  "failed",
  "unknown",
]);

function lastOf(state: BidState): LastBid | null {
  if (state.status === "success" && state.data) {
    return {
      answer: bidAnswerOf({ ok: true, accepted: state.data.accepted }),
      answeredAt: state.data.answeredAt,
    };
  }
  if (state.status === "error" && state.variables) {
    const { error } = state;
    return {
      answer: bidAnswerOf({ ok: false, error, unanswered: state.variables.attempts.unanswered }),
      answeredAt: error instanceof BidFailure ? error.answeredAt : state.submittedAt,
    };
  }
  return null;
}

/**
 * True until `until` (client ms). A room that mounts after it (a remount 10 s after the answer) starts false, so an
 * old toast never flashes; otherwise a timer ends it.
 */
function useUntil(until: number | null): boolean {
  const [passed, setPassed] = useState<number | null>(() =>
    until !== null && Date.now() >= until ? until : null,
  );
  useEffect(() => {
    if (until === null) return;
    const timer = setTimeout(() => setPassed(until), Math.max(0, until - Date.now()));
    return () => clearTimeout(timer);
  }, [until]);
  return until !== null && passed !== until;
}

interface BidDeps {
  api: ApiClient;
  session: Session;
}

/**
 * This user's bids in the drop, from the mutation cache: whether one is in flight, and the last answer. "This
 * user's": tapped by the identity on screen, or by the same `Me.userId` before a hand-over back to them (B5) — never
 * another person's lock or toast.
 */
function useMyBids(dropId: string, { api, session }: BidDeps) {
  const acting = useActingAs(session);
  const queryClient = useQueryClient();
  const owner = knownOwner(queryClient, api, acting);
  const states = useMutationState({
    filters: { mutationKey: bidMutationKey(dropId) },
    select: (mutation) => mutation.state as BidState,
  });
  const mine = states.filter(
    ({ variables }) =>
      variables !== undefined &&
      (variables.as.current() || (variables.owner !== null && variables.owner === owner)),
  );
  const pending = mine.some((state) => state.status === "pending");
  const settled = mine
    .filter((state) => state.status === "success" || state.status === "error")
    .sort((a, b) => a.submittedAt - b.submittedAt)
    .at(-1);
  const last = settled ? lastOf(settled) : null;
  const toastShows = useUntil(
    last && TOASTS.has(last.answer.kind) ? last.answeredAt + BID_TOAST_MS : null,
  );
  return { acting, owner, queryClient, pending, last, toast: toastShows ? last : null };
}

/**
 * The bid (`POST /drops/{dropId}/bids`) for the bar.
 * - `bid()` is a tap: a new key, the bid number and fee the button showed, the tap's identity. While one of this
 *   user's bids is in flight it does nothing (the button is `sending`).
 * - One resend with the same key after no answer, a short 429 or the busy 503 (the server's first decision for a key
 *   is final, so a resend gets a stored 201/409 back), only within 15 s of the tap (B3).
 * - `haptic("placed")` on the 201 (in the mutation's own callback, so it buzzes even if the room remounted); the
 *   user's state, wallet and `/me` refetched after every answer, never patched (B12).
 * - `settling`: the 201's bid, for 3 s, so the bar stays `sending` until the user's state counts it (B6).
 */
export function useBid(dropId: string, deps: BidDeps) {
  const { api } = deps;
  const { acting, owner, queryClient, pending, last, toast } = useMyBids(dropId, deps);
  const placed = last?.answer.kind === "placed" ? last.answer : null;
  const settleOpen = useUntil(placed && last ? last.answeredAt + BID_SETTLE_MS : null);

  const { mutate } = useMutation({
    mutationKey: bidMutationKey(dropId),
    mutationFn: async ({
      key,
      expectedBidNumber,
      useFreeToken,
      as,
      tappedAt,
      attempts,
    }: BidVariables): Promise<BidResult> => {
      let left = false;
      try {
        const accepted = await unwrap(
          api.POST("/drops/{dropId}/bids", {
            params: { path: { dropId }, header: idempotencyHeader(key) },
            body: { expectedBidNumber, useFreeToken },
            middleware: [
              ...as.middleware,
              {
                onRequest({ request }) {
                  // After the identity's check and the token: only a request that really leaves counts as sent.
                  if (Date.now() - tappedAt > BID_RESEND_WINDOW_MS) {
                    throw new ApiError(
                      { code: "UNKNOWN" },
                      { cause: new Error("not sent: too long after the tap") },
                    );
                  }
                  left = true;
                  return request;
                },
              },
            ],
          }),
        );
        return { accepted, answeredAt: Date.now() };
      } catch (error) {
        const problem = toProblem(error);
        const mayHaveBid =
          problem.code === "NETWORK" ||
          (problem.code === "UNKNOWN" && problem.retryAfterS === undefined);
        if (left && mayHaveBid) attempts.unanswered = true;
        throw new BidFailure(error, Date.now());
      }
    },
    retry: retryBid,
    retryDelay: (_failures, error) => rateLimitDelayMs(error) ?? busyDelayMs(error) ?? 0,
    onSuccess: (_result, { as }) => {
      if (as.current()) haptic("placed");
    },
    // Fire and forget: a returned promise would keep the bid pending until the refetches end (F04 review Q1).
    onSettled: () => {
      for (const queryKey of [queryKeys.dropMe(dropId), queryKeys.wallet, queryKeys.me]) {
        void queryClient.invalidateQueries({ queryKey });
      }
    },
  });

  const bid = useCallback(
    ({ expectedBidNumber, useFreeToken }: { expectedBidNumber: number; useFreeToken: boolean }) => {
      if (pending) return;
      mutate({
        key: newIdempotencyKey(),
        expectedBidNumber,
        useFreeToken,
        as: acting,
        owner,
        tappedAt: Date.now(),
        attempts: { unanswered: false },
      });
    },
    [acting, mutate, owner, pending],
  );

  return {
    bid,
    pending,
    last,
    toast,
    owner,
    settling: settleOpen ? placed : null,
  };
}

/** For the room's gate (B8): hold the navigation while a bid of this user is in flight or its toast shows. */
export function useBidHold(dropId: string, deps: BidDeps): boolean {
  const { pending, toast } = useMyBids(dropId, deps);
  return pending || toast !== null;
}

/** For the room: the last answer, when it is G6's (`ON_BREAK`, `EXCLUDED`). */
export function useBidBreak(dropId: string, deps: BidDeps): LastBid | null {
  const { last } = useMyBids(dropId, deps);
  return last && (last.answer.kind === "onBreak" || last.answer.kind === "excluded") ? last : null;
}
