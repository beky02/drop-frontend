"use client";

import {
  ApiError,
  RATE_LIMIT_MAX_WAIT_S,
  idempotencyHeader,
  isImplemented,
  isOutcomeUnknown,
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
import { useMutation, useQueryClient, type MutateOptions } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { useActingAs, type Acting } from "../../lib/acting-as";
import { API_MODE, api as appApi, session as appSession } from "../../lib/api";
import type { Session } from "../../lib/session";
import { deadlineIn, msLeft, passed, type Deadline } from "../../lib/answer-by";
import { knownOwner, ownerOf } from "../../lib/owner";
import { joinKeys as appJoinKeys, type JoinKeys } from "./join-key";

/** How long a join waits for `/me` (whose key to send). The join's own request has no limit (rule 2, F04d Q6). */
const OWNER_MAX_WAIT_MS = 60_000;

/**
 * Whether the server takes the one-time tick's body (B20): mock mode always (it asks for it); live mode once the
 * contract marks the body built — before that the live-mode gate would refuse the request, and the server never asks.
 */
export const sendsAckIn = (mode: typeof API_MODE): boolean =>
  mode === "mock" || isImplemented("requestBodies", "POST /drops/{dropId}/registrations body");
const SENDS_ACK = sendsAckIn(API_MODE);

/**
 * The contract's busy answer (503 `INTERNAL` with `Retry-After`: nothing charged or stored, "retry it with its key"),
 * in seconds, else undefined.
 */
function busyFor(error: unknown): number | undefined {
  const problem = toProblem(error);
  return error instanceof ApiError && problem.code === "UNKNOWN" ? problem.retryAfterS : undefined;
}

/** The wait before resending a short busy answer on its own (like a short 429), or null. */
function busyDelayMs(error: unknown): number | null {
  const seconds = busyFor(error);
  return seconds !== undefined && seconds <= RATE_LIMIT_MAX_WAIT_S ? seconds * 1000 : null;
}

/** How long a final answer asks "Try again" to wait (a 429 or the busy 503's `Retry-After`), in seconds. */
function holdFor(error: unknown): number | undefined {
  const problem = toProblem(error);
  if (problem.code === "RATE_LIMITED") return problem.retryAfterS ?? 1;
  return busyFor(error);
}

/**
 * The join that didn't leave: `/me` didn't say whose it is, or storage can't read that owner's kept key (F04e A1).
 * Never a refusal, since an earlier send of that owner's may have charged, and not resent by itself: `/me` was already
 * retried, and waiting again would double the limit. Try again asks again.
 */
class NotSent extends ApiError {
  constructor(cause: unknown) {
    const network = toProblem(cause).code === "NETWORK";
    super({ code: network ? "NETWORK" : "UNKNOWN" }, { cause });
  }
}

/**
 * The answers shown as "couldn't add you". While another send is open or has just ended the join, none of them says
 * that nothing was charged (F04c K5, F04d M19 and N7).
 */
const SHOWN_AS_REFUSED: ReadonlySet<string> = new Set(["FORBIDDEN", "FLAG_OFF", "NOT_FOUND"]);

export interface JoinVariables {
  /**
   * The key and whose it is (F04d D5). When `/me` hadn't answered at the tap, or storage couldn't read that owner's
   * keys (F04e A1), both are settled once, before the first send: that owner's kept key, else this one. Nothing is sent
   * while storage can't say. "Try again" and every resend then have the same.
   */
  action: {
    key: IdempotencyKey;
    owner: string | null;
    settled: boolean;
    /**
     * The one-time tick's body goes with this key (F27a): ticked on the tap, or the kept key was first sent with it
     * (review M2: a key always travels with the body it was first sent with). Every send of the action carries it, where
     * the server takes it (`sendsAck`).
     */
    acknowledge: boolean;
  };
  /** Whose tap it was: every resend and "Try again" is sent as that identity, or not at all (F04c K1). */
  as: Acting;
  /**
   * Whether one of this action's sends may have charged (F04c K5). The store keeps the same across actions; this is
   * what holds when storage refuses.
   */
  attempts: { mayHaveCharged: boolean };
}

export type JoinCallbacks = MutateOptions<Schemas["JoinResult"], Error, JoinVariables>;

/**
 * Each action's hold on its key (F04e A7, review Q1): from its first send, token wait included, until the action is
 * answered, so also through TanStack's wait before a resend. Keyed by the action, which every attempt shares.
 */
const holding = new WeakMap<JoinVariables["action"], () => void>();
const letGo = (action: JoinVariables["action"]) => {
  holding.get(action)?.();
  holding.delete(action);
};

export interface JoinDeps {
  api?: ApiClient;
  keys?: JoinKeys;
  session?: Session;
  /** Tests shorten the wait for `/me`; the app uses a minute. */
  maxWaitMs?: number;
  /** Whether the server takes the tick's body (default: mock mode, or the contract marks it built). */
  sendsAck?: boolean;
}

/**
 * Whether the join is still the same action after this failure, so its key must be kept: the outcome is unknown
 * (NETWORK, UNKNOWN, a final RATE_LIMITED — the server may have joined), `INSUFFICIENT_FUNDS`, which A4b answers
 * with a top-up and the **same** key (contract: failures aren't stored, so the retry is evaluated again), or a 401 / 403
 * (the session and consent checks run before the replay, so they say nothing about an earlier attempt with this key;
 * F04c K5). Keys are per user, so keeping one is always safe. Any other coded answer is definitive: the next tap is a
 * new join with a new key.
 */
export function keepsJoinKey(error: unknown): boolean {
  if (isOutcomeUnknown(error)) return true;
  switch (toProblem(error).code) {
    case "INSUFFICIENT_FUNDS":
    case "UNAUTHENTICATED":
    case "CONSENT_REQUIRED":
    case "FORBIDDEN":
      return true;
    default:
      return false;
  }
}

/**
 * A4's join (`POST /drops/{dropId}/registrations`), owned by the page so its busy lock and key outlive the sheets (a
 * sheet reopened during a 429's wait shows the same busy button; F04a money note).
 *
 * - `join()` is a tap on "Pay ETB 10 & join" or the re-join after a top-up: the kept key when this join is still open
 *   (in `sessionStorage` by drop id, so a reload on the way back from telebirr keeps it), else a new one, stored before
 *   it is sent. A tap while one is in flight does nothing.
 * - Resends with the same variables: once after a lost answer (NETWORK, `shouldRetryMutation`; the server replays its
 *   stored 201) and once after a 429 of at most 10 s (`Retry-After`). `retry()` is G3's and the generic error's "Try
 *   again": the same variables again, never a new key.
 * - The key is dropped on 200/201 and on a definitive refusal with no send open or on its way; kept otherwise
 *   ({@link keepsJoinKey}). A key a 200/201 ended is never written back by a later send, which only replays it.
 * - It is sent only as the identity of the render that was tapped, resends included (F04c K1), and only with a key
 *   of that user's (F04d D5): tapped before `/me` answered, it waits for it, and without it sends nothing.
 * - A send is open from the moment it leaves until its own answer says it charged nothing (K5): a coded answer or
 *   the contract's busy 503. The store keeps every open send across taps, Back and a reload. While one is open, or
 *   when this send's mark is gone because a 200/201 ended the join meanwhile, a 403 `FORBIDDEN`, a FLAG_OFF or a 404
 *   reads as unknown. While one is open a refusal keeps the key. A 200/201 of the identity on screen ends them all; a
 *   previous identity's ends the key only if no other send is open.
 * - Whatever the answer, the wallet, every list and this drop are refetched (never patched): the balance, "Joined" and
 *   the count on screen are the server's — also after an unknown outcome, when it may have charged.
 */
export function useJoin(
  dropId: string,
  {
    api = appApi,
    keys: allKeys = appJoinKeys,
    session = appSession,
    maxWaitMs = OWNER_MAX_WAIT_MS,
    sendsAck = SENDS_ACK,
  }: JoinDeps = {},
) {
  const acting = useActingAs(session);
  const queryClient = useQueryClient();
  /** A tap (or Try again) is on its way: a second one before React re-renders sends nothing (F27a). */
  const inFlight = useRef(false);
  /** "Try again" waits for the last answer's `Retry-After` (F27a; F04f's row), as a deadline on both clocks. */
  const [heldUntil, setHeldUntil] = useState<Deadline | null>(null);
  const mutation = useMutation({
    mutationFn: async ({ action, as, attempts }: JoinVariables) => {
      if (!action.owner) {
        try {
          action.owner = await ownerOf(queryClient, api, as, deadlineIn(maxWaitMs));
        } catch (error) {
          throw new NotSent(error);
        }
      }
      const keys = allKeys.of(action.owner);
      if (!action.settled) {
        if (!keys.readable(dropId)) throw new NotSent(new Error("storage can't read the kept key"));
        const kept = keys.get(dropId);
        if (kept) {
          action.key = kept;
          action.acknowledge ||= keys.acknowledged(dropId);
        }
        keys.set(dropId, action.key);
        action.settled = true;
      }
      if (action.acknowledge) keys.markAcknowledged(dropId);
      const { key, acknowledge } = action;
      if (!holding.has(action)) holding.set(action, keys.hold(dropId));
      let left = false;
      const earlier = attempts.mayHaveCharged;
      const send = newIdempotencyKey(); // each request its own id: only its answer closes it
      try {
        const joined = await unwrap(
          api.POST("/drops/{dropId}/registrations", {
            params: { path: { dropId }, header: idempotencyHeader(key) },
            ...(acknowledge && sendsAck
              ? { body: { acknowledgeNonRefundable: true as const } }
              : {}),
            middleware: [
              ...as.middleware,
              {
                // After the identity's check: only a request that really leaves is open.
                onRequest({ request }) {
                  attempts.mayHaveCharged = true;
                  left = true;
                  keys.markSent(dropId, key, send);
                  return request;
                },
              },
            ],
          }),
        );
        keys.joined(dropId, key); // a later send with it only replays this
        const ends = as.current()
          ? (keys.get(dropId) ?? key) === key
          : keys.openSends(dropId).join() === send; // else the next identity's send may need it
        if (ends) keys.clear(dropId);
        else keys.unmarkSent(dropId, send);
        return joined;
      } catch (error) {
        const problem = toProblem(error);
        // UNKNOWN with a Retry-After is the contract's busy 503: nothing was changed.
        const mayHaveActed =
          problem.code === "NETWORK" ||
          (problem.code === "UNKNOWN" && problem.retryAfterS === undefined);
        if (mayHaveActed) throw error;
        // Left and not open: a 200/201 ended the join meanwhile (M19), or before it left, so it was never marked
        // (F04e A7). Either way it charged.
        const endedMeanwhile = left && !keys.openSends(dropId).includes(send);
        keys.unmarkSent(dropId, send);
        // This send charged nothing. An earlier one of this tap, or one still open from another screen (kept across
        // Back and a reload), still may have (review M3).
        attempts.mayHaveCharged = earlier || endedMeanwhile || keys.openSends(dropId).length > 0;
        if (
          SHOWN_AS_REFUSED.has(problem.code) &&
          (earlier || endedMeanwhile || keys.openSends(dropId).length > 0)
        ) {
          throw new ApiError({ code: "UNKNOWN" }, { cause: error });
        }
        throw error;
      }
    },
    // One resend after a lost answer, a short 429 or a short busy 503, with the same variables (the same key).
    retry: (failures, error) =>
      !(error instanceof NotSent) &&
      (shouldRetryMutation(failures, error) ||
        shouldRetryRateLimited(failures, error) ||
        (failures < 1 && busyDelayMs(error) !== null)),
    retryDelay: (_failures, error) => rateLimitDelayMs(error) ?? busyDelayMs(error) ?? 0,
    onError: (error, { action, as, attempts }) => {
      const seconds = error instanceof NotSent ? undefined : holdFor(error);
      setHeldUntil(seconds === undefined ? null : deadlineIn(seconds * 1000));
      letGo(action); // before inUse: only the others' sends count
      if (!action.owner || !action.settled) return; // nothing was sent
      const keys = allKeys.of(action.owner);
      if (!as.current() || keepsJoinKey(error) || attempts.mayHaveCharged) return;
      if (!keys.inUse(dropId)) keys.clear(dropId); // no open send needs it, and none is on its way
    },
    // Fire and forget: TanStack awaits a returned promise before it reports the answer, so returning the refetches
    // would keep the button busy — and G3 or "You're in!" hidden — until they finish, retries and all (review Q1).
    onSettled: (_data, error, { action }) => {
      inFlight.current = false;
      letGo(action); // answered (onError let go already)
      for (const queryKey of [queryKeys.wallet, queryKeys.allDrops, queryKeys.dropAll(dropId)]) {
        void queryClient.invalidateQueries({ queryKey });
      }
      // The tick lives on `Me.entryFeeAcknowledged` (B20): read again after a ticked send, or when the server asked.
      if (action.acknowledge || toProblem(error).code === "ENTRY_FEE_ACK_REQUIRED") {
        void queryClient.invalidateQueries({ queryKey: queryKeys.me });
      }
    },
  });

  const { mutate, isPending, isError, error, variables } = mutation;
  // Where the key lives when storage refuses it: the last attempt's variables, while that join is still open.
  const open =
    isError && (keepsJoinKey(error) || variables.attempts.mayHaveCharged) ? variables : null;

  // The hold ends by itself: one timer (`retry()` also checks the deadline, which a sleep can't stretch).
  useEffect(() => {
    if (heldUntil === null) return;
    const timer = setTimeout(() => setHeldUntil(null), Math.max(0, msLeft(heldUntil)));
    return () => clearTimeout(timer);
  }, [heldUntil]);

  const join = useCallback(
    (callbacks?: JoinCallbacks, { acknowledge = false }: { acknowledge?: boolean } = {}) => {
      if (isPending || inFlight.current) return;
      // The last answer said when to come back (a 429, the busy 503): the join is still open with its key, so a tap on
      // the bar is the same join as Try again, and waits as long (review Q1).
      if (heldUntil !== null && !passed(heldUntil)) return;
      inFlight.current = true;
      setHeldUntil(null);
      const owner = knownOwner(queryClient, api, acting);
      const keys = owner ? allKeys.of(owner) : null;
      // Settled now only from keys storage can read: else before the first send, or not sent (F04e A1).
      const settled = keys?.readable(dropId) ?? false;
      const stored = settled ? keys?.get(dropId) : null;
      const key = stored ?? open?.action.key ?? newIdempotencyKey();
      if (settled) keys?.set(dropId, key);
      const attempts = {
        mayHaveCharged: open?.action.key === key && open.attempts.mayHaveCharged,
      };
      // A kept key goes with the body it was first sent with (review M2).
      const keptTick =
        (stored != null && (keys?.acknowledged(dropId) ?? false)) ||
        (open?.action.key === key && open.action.acknowledge);
      mutate(
        {
          action: { key, owner, settled, acknowledge: acknowledge || keptTick },
          as: acting,
          attempts,
        },
        callbacks,
      );
    },
    [acting, allKeys, api, dropId, heldUntil, isPending, mutate, open, queryClient],
  );

  const retry = useCallback(
    (callbacks?: JoinCallbacks) => {
      if (isPending || inFlight.current || !variables) return;
      if (heldUntil !== null && !passed(heldUntil)) return; // the server said when: not before
      inFlight.current = true;
      mutate(variables, callbacks);
    },
    [heldUntil, isPending, mutate, variables],
  );

  return {
    join,
    retry,
    isPending,
    /** "Try again" waits for the server's `Retry-After` until then (the button stays locked). */
    retryHeld: heldUntil !== null,
    /** When the hold ends (read it with `msLeft`); null when Try again may go now. */
    retryAt: heldUntil,
    /** Whether a send of the last failed tap may have charged (for "nothing was charged", `joinRefusal`). */
    mayHaveCharged: isError ? variables.attempts.mayHaveCharged : false,
  };
}
