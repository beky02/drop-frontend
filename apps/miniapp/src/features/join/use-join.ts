"use client";

import {
  ApiError,
  idempotencyHeader,
  isOutcomeUnknown,
  newIdempotencyKey,
  queryKeys,
  toProblem,
  unwrap,
  type ApiClient,
  type IdempotencyKey,
  type Schemas,
  keyedWriteResendDelayMs,
  resendKeyedWrite,
} from "@drop/api";
import {
  useMutation,
  useQueryClient,
  type MutateOptions,
  type QueryClient,
} from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { useActingAs, type Acting } from "../../lib/acting-as";
import { api as appApi, session as appSession } from "../../lib/api";
import type { Session } from "../../lib/session";
import { deadlineIn, msLeft, passed, type Deadline } from "../../lib/answer-by";
import { knownOwner, ownerOf } from "../../lib/owner";
import { joinKeys as appJoinKeys, type JoinKeys } from "./join-key";

/** How long a join waits for `/me` (whose key to send). The join's own request has no limit (rule 2, F04d Q6). */
const OWNER_MAX_WAIT_MS = 60_000;

/**
 * The contract's busy answer (503 `INTERNAL` with `Retry-After`: nothing charged or stored, "retry it with its key"),
 * in seconds, else undefined.
 */
function busyFor(error: unknown): number | undefined {
  const problem = toProblem(error);
  return error instanceof ApiError && problem.code === "UNKNOWN" ? problem.retryAfterS : undefined;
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
     * (review M2: a key always travels with the body it was first sent with). Every send of the action carries it (the
     * server records it since 0.13.18, B20b).
     */
    acknowledge: boolean;
    /**
     * The key was made at this tap: nothing was sent with it before (no kept key, no join still open). A kept key's
     * 200/201 may be the server's stored answer, whose `balanceAfterSantim` is from then (F57c review M1).
     */
    fresh: boolean;
  };
  /** Whose tap it was: every resend and "Try again" is sent as that identity, or not at all (F04c K1). */
  as: Acting;
  /**
   * Whether one of this action's sends may have charged (F04c K5). The store keeps the same across actions; this is
   * what holds when storage refuses.
   */
  attempts: { mayHaveCharged: boolean };
}

/**
 * A 200/201's answer, with when it landed on this phone (F57c): the wallet's write and You're in compare it with later
 * reads (a newer one wins). `mayBeReplay`: an earlier send of this key may have reached the server (a resend, Try
 * again, a kept key), so this may be its stored answer and its balance from then (the contract: a retry with the key
 * "returns this stored response again"). Then the balance is read, never taken from it (review M1); "joined" and the
 * entry (the registration's own) still hold.
 */
export type JoinAnswer = Schemas["JoinResult"] & { answeredAt: number; mayBeReplay: boolean };

export type JoinCallbacks = MutateOptions<JoinAnswer, Error, JoinVariables>;

/** The join's mutation key: You're in finds this page load's answer for the drop by it (F57c D2). */
export const joinMutationKey = (dropId: string) => ["join", dropId] as const;

/**
 * The server's balance after a 200/201 (`balanceAfterSantim`) written into the wallet's cache (F57c D1, the owner's
 * "use those numbers"), stamped with the answer's time, after cancelling any older read still in flight (it can't land
 * over it). The wallet is then marked stale: its next reader reads today's spend and the rest. Nothing is written when
 * the wallet isn't cached (the readers read it).
 */
export async function writeJoinAnswer(queryClient: QueryClient, answer: JoinAnswer) {
  await queryClient.cancelQueries({ queryKey: queryKeys.wallet, exact: true });
  queryClient.setQueryData<Schemas["Wallet"]>(
    queryKeys.wallet,
    (old) => (old ? { ...old, balanceSantim: answer.balanceAfterSantim } : old),
    { updatedAt: answer.answeredAt },
  );
  await queryClient.invalidateQueries({ queryKey: queryKeys.wallet, refetchType: "none" });
}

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
  /**
   * The page moves on after a 200/201 (V2 Detail, F57c D1): its answer stands in, nothing is re-read; the wallet gets
   * its balance and the rest is marked stale for its next reader. A refusal or an unknown outcome reads as before.
   */
  leavesOnSuccess?: boolean;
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
 * - Resends with the same variables, once (`resendKeyedWrite`): after no answer (the server replays its stored 201), a
 *   429 or the busy 503 of at most 10 s (`Retry-After`). `retry()` is G3's and the generic error's "Try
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
 * - Whatever the answer, the wallet, every list and this drop are refetched: the balance, "Joined" and the count on
 *   screen are the server's — also after an unknown outcome, when it may have charged. A page that moves on after a
 *   fresh 200/201 (`leavesOnSuccess`) takes the answer's balance instead and marks the rest stale (F57c D1).
 */
export function useJoin(
  dropId: string,
  {
    api = appApi,
    keys: allKeys = appJoinKeys,
    session = appSession,
    maxWaitMs = OWNER_MAX_WAIT_MS,
    leavesOnSuccess = false,
  }: JoinDeps = {},
) {
  const acting = useActingAs(session);
  const queryClient = useQueryClient();
  /** A tap (or Try again) is on its way: a second one before React re-renders sends nothing (F27a). */
  const inFlight = useRef(false);
  /** The page that joins is still there: only then does it move on with a 200/201's answer (F57c review Q2). */
  const hostMounted = useRef(true);
  useEffect(() => {
    hostMounted.current = true;
    return () => {
      hostMounted.current = false;
    };
  }, []);
  /** "Try again" waits for the last answer's `Retry-After` (F27a; F04f's row), as a deadline on both clocks. */
  const [heldUntil, setHeldUntil] = useState<Deadline | null>(null);
  const mutation = useMutation({
    mutationKey: joinMutationKey(dropId),
    mutationFn: async ({ action, as, attempts }: JoinVariables): Promise<JoinAnswer> => {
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
          action.fresh = false;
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
            ...(acknowledge ? { body: { acknowledgeNonRefundable: true as const } } : {}),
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
        return { ...joined, answeredAt: Date.now(), mayBeReplay: !action.fresh || earlier };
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
    retry: (failures, error) => !(error instanceof NotSent) && resendKeyedWrite(failures, error),
    // An arrow, not the helper itself: its `error: unknown` would make TanStack infer this mutation's error as unknown.
    retryDelay: (failures, error) => keyedWriteResendDelayMs(failures, error),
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
    onSettled: (data, error, { action, as }) => {
      inFlight.current = false;
      letGo(action); // answered (onError let go already)
      // A 200/201 on a page that moves on (still there when it lands: one left before it re-reads what now shows,
      // review Q2): its answer stands in (F57c D1). The wallet takes its balance only from a fresh answer (never a
      // replay's, review M1) and for the tapping identity (a hand-over removed its cache); otherwise it is read.
      const leaves = data !== undefined && leavesOnSuccess && hostMounted.current;
      const writes = leaves && !data.mayBeReplay && as.current();
      if (writes) void writeJoinAnswer(queryClient, data);
      if (!writes) void queryClient.invalidateQueries({ queryKey: queryKeys.wallet });
      // What is on screen is read again at once; the rest when it next shows (F57): My drops gains the drop. On a page
      // that moves on, all of it when it next shows.
      for (const queryKey of [
        queryKeys.allDrops,
        queryKeys.dropAll(dropId),
        queryKeys.myDropsRoot,
      ]) {
        void queryClient.invalidateQueries({ queryKey, refetchType: leaves ? "none" : "active" });
      }
      // The tick lives on `Me.entryFeeAcknowledged` (B20): read again after a ticked send, or when the server asked.
      // Otherwise `/me` is only marked stale (`onboarding.dropJoined`): its next reader reads it, not the bell now (F57).
      const ackChanged = action.acknowledge || toProblem(error).code === "ENTRY_FEE_ACK_REQUIRED";
      void queryClient.invalidateQueries({
        queryKey: queryKeys.me,
        refetchType: ackChanged ? "active" : "none",
      });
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
          action: {
            key,
            owner,
            settled,
            acknowledge: acknowledge || keptTick,
            fresh: stored == null && open === null,
          },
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
