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
import { useCallback, useEffect, useRef, useState } from "react";
import { useActingAs, type Acting } from "../../lib/acting-as";
import { useConfig } from "../../config/use-config";
import { answerBy, deadlineIn, earliest, passed, type Deadline } from "../../lib/answer-by";
import { useAppLive } from "../../lib/live";
import { knownOwner } from "../../lib/owner";
import type { Session } from "../../lib/session";
import { bidAnswerOf, type BidAnswer } from "./bid-answer";

/**
 * A tap's whole life (B3): a send leaves only this soon after the tap (TanStack's resume after a hidden page doesn't
 * send it late), and one that has no answer by then reads as unanswered (no hung "Placing bid…" or held result).
 */
export const BID_RESEND_WINDOW_MS = 15_000;
/** How long an answer's toast shows (B7). */
export const BID_TOAST_MS = 4_000;
/** The toasts that say what to do about money ("can't charge you twice", "you weren't charged") stay longer (a11y A3). */
export const BID_LONG_TOAST_MS = 8_000;
/** After a 201, the longest the button waits for the user's state to count the bid (B6). */
export const BID_SETTLE_MS = 3_000;
/** "Still checking" starts this long after the decision ceiling (`config.bid.decisionCeilingMs` + 1 s, O26). */
export const CHECK_MARGIN_MS = 1_000;

export const bidMutationKey = (dropId: string) => ["bid", dropId] as const;

export interface BidVariables {
  /** Made at the tap (B1); the mutation's own resend is the only other request that sends it (B2). */
  key: IdempotencyKey;
  /** The bid number the button showed with its fee, from the same user state (F06a D1). */
  expectedBidNumber: number;
  /** Whose tap it was: every send is that identity's, or isn't sent (F04c K1). */
  as: Acting;
  /** `Me.userId` at the tap, if `/me` had answered: the lock and the answer stay this user's after a hand-over. */
  owner: string | null;
  /** The end of the tap's resend window (F27a): moving the clock back can't stretch it, nor can a sleep. */
  sendBy: Deadline;
  /**
   * The decision ceiling + 1 s after the tap (`config.bid.decisionCeilingMs`, O26): the first try waits for an answer
   * until then; with none, the room says "Still checking" and the one resend goes with the same key, until `sendBy`.
   */
  checkBy: Deadline;
  /** Set when one of this tap's sends left and got no answer: a later refusal doesn't say it didn't bid (B4). */
  attempts: { unanswered: boolean; tries: number };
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
  /**
   * The mutation's own result or error: the same object in every room that shows this answer, as long as the mutation
   * lives (the page's life), so an answer's toast is pushed once whatever remounts.
   */
  origin: object;
}

/** How long each answer's toast shows; none for the rest (A1 shows G6, quiet is the app's). */
const TOAST_MS: Partial<Record<BidAnswer["kind"], number>> = {
  placed: BID_TOAST_MS,
  tooLate: BID_TOAST_MS,
  feeChanged: BID_TOAST_MS,
  flagOff: BID_LONG_TOAST_MS,
  failed: BID_LONG_TOAST_MS,
  unknown: BID_LONG_TOAST_MS,
};

function lastOf(state: BidState): LastBid | null {
  if (state.status === "success" && state.data) {
    return {
      answer: bidAnswerOf({ ok: true, accepted: state.data.accepted }),
      answeredAt: state.data.answeredAt,
      origin: state.data,
    };
  }
  if (state.status === "error" && state.variables) {
    const { error } = state;
    return {
      answer: bidAnswerOf({ ok: false, error, unanswered: state.variables.attempts.unanswered }),
      answeredAt: error instanceof BidFailure ? error.answeredAt : state.submittedAt,
      origin: error ?? state.variables,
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

/**
 * True from `at` (client ms) on, null: never. A room that mounts after it starts true; otherwise a timer flips it.
 */
function useAfter(at: number | null): boolean {
  const [reached, setReached] = useState<number | null>(() =>
    at !== null && Date.now() >= at ? at : null,
  );
  useEffect(() => {
    if (at === null) return;
    const timer = setTimeout(() => setReached(at), Math.max(0, at - Date.now()));
    return () => clearTimeout(timer);
  }, [at]);
  return at !== null && reached === at;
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
  const pendingSince = mine.find((state) => state.status === "pending")?.submittedAt ?? null;
  const settled = mine
    .filter((state) => state.status === "success" || state.status === "error")
    .sort((a, b) => a.submittedAt - b.submittedAt)
    .at(-1);
  const last = settled ? lastOf(settled) : null;
  const toastMs = last ? TOAST_MS[last.answer.kind] : undefined;
  const toastShows = useUntil(last && toastMs ? last.answeredAt + toastMs : null);
  return {
    acting,
    owner,
    queryClient,
    pending,
    pendingSince,
    last,
    toast: toastShows ? last : null,
  };
}

/**
 * The bid (`POST /drops/{dropId}/bids`) for the bar.
 * - `bid()` is a tap: a new key, the bid number and fee the button showed, the tap's identity. While one of this
 *   user's bids is in flight it does nothing (the button is `sending`).
 * - One resend with the same key after no answer, a short 429 or the busy 503 (the server's first decision for a key
 *   is final, so a resend gets a stored 201/409 back), only within 15 s of the tap (B3).
 * - `haptic("placed")` on the 201 (in the mutation's own callback, so it buzzes even if the room remounted). The
 *   user's state and wallet after it are the server's numbers (B12; F57, the owner's yes): a 201's `you` follows on the
 *   socket, so the live store waits for it (`expectYou`) and reads REST only if it doesn't come; a refusal or an
 *   unknown outcome reads them at once. `/me` (today's spend, for the limits) is read only while safer play shows
 *   them, otherwise marked stale for its next reader; My drops' rows and the drop's bid log are marked stale (not on
 *   screen in the room). Never a local sum.
 * - `settling`: the 201's bid, for 3 s, so the bar stays `sending` until the user's state counts it (B6).
 */
export function useBid(dropId: string, deps: BidDeps) {
  const { api } = deps;
  const live = useAppLive();
  const { acting, owner, queryClient, pending, pendingSince, last, toast } = useMyBids(
    dropId,
    deps,
  );
  // The cached copy, never read on mount (F75 D5: the room mounts for every player in the same second).
  const config = useConfig(api, { readOnMount: false });
  const ceilingMs = config.bid.decisionCeilingMs;
  const saferPlay = config.flags.saferPlay;
  // "Placing bid…" until the ceiling + 1 s after the tap, then "Still checking your bid…" (still locked, O26).
  const checking = useAfter(
    pendingSince === null ? null : pendingSince + ceilingMs + CHECK_MARGIN_MS,
  );
  const placed = last?.answer.kind === "placed" ? last.answer : null;
  const settleOpen = useUntil(placed && last ? last.answeredAt + BID_SETTLE_MS : null);

  const { mutate } = useMutation({
    mutationKey: bidMutationKey(dropId),
    // Kept for the page's life, not TanStack's 5 minutes after the bar unmounts: G6 is this answer, and the bar
    // isn't mounted while G6 shows (review Q1). A drop has at most a few dozen taps.
    gcTime: Infinity,
    mutationFn: async ({
      key,
      expectedBidNumber,
      as,
      sendBy,
      checkBy,
      attempts,
    }: BidVariables): Promise<BidResult> => {
      let left = false;
      // The first try waits until the ceiling + 1 s, the resend (same variables, same key) until the tap's window ends.
      const first = attempts.tries === 0;
      attempts.tries += 1;
      const deadline = first ? earliest(checkBy, sendBy) : sendBy;
      try {
        // No answer by the deadline: NETWORK, so unanswered once it left (review Q2, L2).
        const accepted = await answerBy(deadline, (signal) =>
          unwrap(
            api.POST("/drops/{dropId}/bids", {
              params: { path: { dropId }, header: idempotencyHeader(key) },
              // Paid bids only (ADR-F09): every bid is paid from the balance. Contract 0.12.0 still requires the
              // field (request 018), so it is always false.
              body: { expectedBidNumber, useFreeToken: false },
              signal,
              middleware: [
                ...as.middleware,
                {
                  onRequest({ request }) {
                    // After the identity's check and the token: only a request that really leaves counts as sent.
                    if (passed(sendBy)) {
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
          ),
        );
        return { accepted, answeredAt: Date.now() };
      } catch (error) {
        const problem = toProblem(error);
        // No answer, or a server's 5xx: the busy 503 too (0.13.20: not decided within the ceiling) — a timeout, after
        // which no later refusal but a 409 may say "not charged" (O26; review L1: a resend never sent, or a 429).
        const mayHaveBid =
          problem.code === "NETWORK" ||
          (problem.code === "UNKNOWN" &&
            (problem.retryAfterS === undefined || problem.status !== undefined));
        if (left && mayHaveBid) attempts.unanswered = true;
        // Out of time before it left (waiting for a token): not sent, so not a glitch to resend.
        const notSent =
          !left && problem.code === "NETWORK"
            ? new ApiError({ code: "UNKNOWN" }, { cause: error })
            : error;
        throw new BidFailure(notSent, Date.now());
      }
    },
    retry: retryBid,
    retryDelay: (_failures, error) => rateLimitDelayMs(error) ?? busyDelayMs(error) ?? 0,
    onSuccess: (_result, { as }) => {
      if (as.current()) haptic("placed");
    },
    // Fire and forget: a returned promise would keep the bid pending until the refetches end (F04 review Q1). A 201:
    // the live store waits for its `you` (the server's numbers) and reads the user's state and wallet only without one;
    // anything else reads them now (F57). The rest is marked stale for when it next shows.
    onSettled: (result) => {
      const userState = [queryKeys.dropMe(dropId), queryKeys.wallet];
      if (result && live) {
        // The 201's balance is the server's: written into the cached wallet (F75 R1, the one writer), never marked
        // stale. The new receipt and its ledger row aren't in it: drop/me and the ledger are marked for the next screen
        // that shows them (review M1). The room shows its `you`; nothing is read unless no `you` comes.
        // Through the live store, which loads the writer as its own chunk (F76: out of the room's first load).
        live.write(dropId, {
          seq: result.accepted.seq,
          balanceSantim: result.accepted.balanceAfterSantim,
        });
        for (const queryKey of [queryKeys.dropMe(dropId), queryKeys.ledgerRoot])
          void queryClient.invalidateQueries({ queryKey, refetchType: "none" });
        live.expectYou(dropId, result.accepted.seq);
      } else for (const queryKey of userState) void queryClient.invalidateQueries({ queryKey });
      for (const queryKey of [queryKeys.myDropsRoot, queryKeys.bidPagesAll(dropId)]) {
        void queryClient.invalidateQueries({ queryKey });
      }
      void queryClient.invalidateQueries({
        queryKey: queryKeys.me,
        refetchType: saferPlay ? "active" : "none",
      });
    },
  });

  // A second tap before the render that shows the first as pending (a double tap) sends nothing: one tap, one bid.
  const tapped = useRef(false);
  // Cleared once the bid is no longer in flight, or a new answer came (one that settled before a render showed it).
  const answeredAt = last?.answeredAt ?? null;
  useEffect(() => {
    if (!pending) tapped.current = false;
  }, [pending, answeredAt]);
  const bid = useCallback(
    ({ expectedBidNumber }: { expectedBidNumber: number }) => {
      if (pending || tapped.current) return;
      tapped.current = true;
      mutate({
        key: newIdempotencyKey(),
        expectedBidNumber,
        as: acting,
        owner,
        sendBy: deadlineIn(BID_RESEND_WINDOW_MS),
        checkBy: deadlineIn(ceilingMs + CHECK_MARGIN_MS),
        attempts: { unanswered: false, tries: 0 },
      });
    },
    [acting, mutate, owner, pending, ceilingMs],
  );

  return {
    bid,
    pending,
    checking: pending && checking,
    last,
    toast,
    owner,
    settling: settleOpen ? placed : null,
  };
}

/**
 * For the room's gate, which already re-renders on every message (so the memoised room doesn't on a bid; review Q4):
 * `hold` the navigation while a bid of this user is in flight (at most the tap's 15 s) or its toast shows (B8), and
 * the last answer when it is G6's (`ON_BREAK`, `EXCLUDED`).
 */
export function useBidRoom(
  dropId: string,
  deps: BidDeps,
): { hold: boolean; onBreak: LastBid | null } {
  const { pending, toast, last } = useMyBids(dropId, deps);
  const onBreak =
    last && (last.answer.kind === "onBreak" || last.answer.kind === "excluded") ? last : null;
  return { hold: pending || toast !== null, onBreak };
}
