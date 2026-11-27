"use client";

import {
  idempotencyHeader,
  isOutcomeUnknown,
  queryKeys,
  toProblem,
  unwrap,
  type ApiClient,
  type IdempotencyKey,
  type Schemas,
} from "@drop/api";
import { TelebirrError, type PayOutcome, type TelebirrBridge } from "@drop/telebirr";
import { useIsMutating, useMutation, useQueryClient } from "@tanstack/react-query";
import type { Acting } from "../../lib/acting-as";
import { answerBy, deadlineIn, earliest, monoNow, type Deadline } from "../../lib/answer-by";
import { api as appApi, loadTelebirr } from "../../lib/api";
import { isOrderId, type OwnerTopups } from "./pending-topup";

/** Poll the order every second for at most a minute (F07 spec: 1 s, max 60 s) — by the clock, not by count (perf P3). */
export const TOPUP_POLL_MS = 1000;
export const TOPUP_POLL_LIMIT = 60;
/** The longest wait for one poll, so that one which hangs doesn't use up the others' minute (F04d review Q3). */
export const TOPUP_POLL_ANSWER_MS = 10_000;
/** The longest wait for the server: from the tap to the sheet, and again from the sheet's close (F04d D4). */
export const TOPUP_MAX_WAIT_MS = 60_000;

export interface TopupVariables {
  /** This top-up's own Idempotency-Key, as `pending.begin()` answered it. */
  key: IdempotencyKey;
  amountSantim: number;
  /** Whose tap it was: the create, the sheet and every poll are that identity's, or don't happen (F04c K1). */
  as: Acting;
  /** The owner's record, with this create already written down (F04d D1). */
  pending: OwnerTopups;
  /** Whether the tapped screen still shows. Left during the create: no sheet opens (plan Q3). */
  onScreen?: () => boolean;
  /** The tap's deadline for everything before the sheet. */
  until?: Deadline;
}

export interface TopupResult {
  /** The order as the server last answered: `PAID`, `FAILED`, `EXPIRED`, or still `PENDING` after the last poll. */
  order: Schemas["TopupOrder"];
  /** What telebirr's sheet said — never whether the money arrived (TDD §2.2). */
  sheet: PayOutcome;
}

const IS_OVER: Record<Schemas["TopupOrder"]["status"], boolean> = {
  PENDING: false,
  PAID: true,
  FAILED: true,
  EXPIRED: true,
};
/** Whether the server ended the order. A status this build doesn't know hasn't: kept (F04d review C6). */
export const endsOrder = (status: Schemas["TopupOrder"]["status"]) => IS_OVER[status] === true;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Whether a failed create is over, so that the next tap is a new action. Only a 422: this key can't go with this
 * amount. Contract 0.12.1 binds the key to its order from the first attempt that records one, "even if that attempt
 * then answers 409, 5xx or is lost", and a 401 or 403 comes before the replay — so after any of those an order may
 * exist for this key, and the same amount again must send it again (F07b, gate Q4 a).
 */
function endsCreate(error: unknown): boolean {
  return !isOutcomeUnknown(error) && toProblem(error).code === "VALIDATION";
}

/**
 * One top-up (TDD §2.2): `POST /wallet/topups` with its key, `bridge.pay()` with the server's `telebirrPayload` as it
 * came, then `GET /wallet/topups/{id}` until the server says something other than `PENDING` — every `pollMs`, for at
 * most `maxWaitMs` (and `pollLimit` polls); once only after the user cancelled the sheet (the server may still know better). A poll without
 * an answer is tried again on the next tick.
 *
 * The action keeps the order itself, whatever became of its screen (F04d D1):
 * - only a create that is written down is sent;
 * - the order is written down before the sheet opens. If it can't be, or the screen was left or the session handed
 *   over meanwhile, no sheet opens: an order whose payload never reached telebirr can't be paid;
 * - it is released on PAID, FAILED or EXPIRED, and after a cancelled sheet's one poll (F04b G3). Contract request
 *   014 asks whether FAILED, EXPIRED and a cancel are final. Anything else keeps it;
 * - the polls end once another screen released it, and on a 404 (F04e A6).
 *
 * No wait on the server outlasts `until` before the sheet or `maxWaitMs` after it (D4).
 */
export async function runTopup({
  api,
  bridge,
  key,
  amountSantim,
  as,
  pending,
  onScreen = () => true,
  pollMs = TOPUP_POLL_MS,
  pollLimit = TOPUP_POLL_LIMIT,
  maxWaitMs = TOPUP_MAX_WAIT_MS,
  pollAnswerMs = TOPUP_POLL_ANSWER_MS,
  until = deadlineIn(maxWaitMs),
}: TopupVariables & {
  api: ApiClient;
  bridge: TelebirrBridge;
  pollMs?: number;
  pollLimit?: number;
  maxWaitMs?: number;
  pollAnswerMs?: number;
}): Promise<TopupResult> {
  const create = pending.opening();
  if (create?.key !== key || create.amountSantim !== amountSantim) {
    throw new Error("a top-up that isn't written down isn't sent");
  }
  let created: Schemas["TopupOrder"];
  try {
    created = await answerBy(until, (signal) =>
      unwrap(
        api.POST("/wallet/topups", {
          params: { header: idempotencyHeader(key) },
          body: { amountSantim },
          middleware: as.middleware,
          signal,
        }),
      ),
    );
  } catch (error) {
    if (as.current() && endsCreate(error)) pending.abandon(key);
    throw error;
  }
  if (!as.current()) throw new Error("the session handed over before telebirr's sheet opened");
  if (!created.telebirrPayload || created.amountSantim !== amountSantim || !isOrderId(created.id)) {
    pending.abandon(key); // it will never be payable from here
    throw new Error("top-up order that can't be paid as tapped");
  }
  if (!onScreen()) throw new Error("the screen was left before telebirr's sheet opened");
  if (!pending.open(key, created.id)) throw new Error("top-up order that couldn't be kept");
  // Nothing may be awaited between the write above and the sheet.
  let sheet: PayOutcome;
  try {
    sheet = await bridge.pay(created.telebirrPayload);
  } catch (error) {
    sheet = error instanceof TelebirrError && error.reason === "cancelled" ? "cancelled" : "failed";
  }
  let order: Schemas["TopupOrder"] = created;
  const polls = sheet === "cancelled" ? 1 : pollLimit;
  // A minute from when the sheet closed: on 3G sixty polls a second apart would take two (perf P3).
  const deadline = deadlineIn(maxWaitMs);
  for (let poll = 0; poll < polls; poll += 1) {
    if (poll > 0) {
      if (monoNow() >= deadline) break;
      await sleep(pollMs);
    }
    if (!as.current()) break;
    // Another screen's check ended it (F04e A6): nothing is left for these polls to decide.
    if (pending.released(created.id)) break;
    try {
      order = await answerBy(earliest(deadline, deadlineIn(pollAnswerMs)), (signal) =>
        checkTopup(api, created.id, as, signal),
      );
    } catch (error) {
      // Not this user's order (0.7.0): asking again won't change that. Kept: only the owner's check releases on it.
      if (toProblem(error).code === "NOT_FOUND") break;
      continue; // no answer this time: the next tick asks again
    }
    if (endsOrder(order.status)) break;
  }
  // After a hand-over a cancelled sheet's poll wasn't sent, so the server never said: kept.
  if (endsOrder(order.status) || (sheet === "cancelled" && as.current())) {
    pending.release(created.id);
  }
  // The payload went to the bridge and nowhere else: not into the mutation cache either (review SEC2).
  return { order: { ...order, telebirrPayload: null }, sheet };
}

/**
 * One look at an order (`GET /wallet/topups/{orderId}`): A4b's "Check again", and each poll. Throws like any read
 * (`ApiError`).
 */
export function checkTopup(api: ApiClient, orderId: string, as: Acting, signal?: AbortSignal) {
  return unwrap(
    api.GET("/wallet/topups/{orderId}", {
      params: { path: { orderId } },
      middleware: as.middleware,
      signal,
    }),
  );
}

export interface TopupDeps {
  api?: ApiClient;
  loadBridge?: () => Promise<TelebirrBridge>;
  /** Tests shorten the polling; the app uses 1 s × 60. */
  pollMs?: number;
  pollLimit?: number;
  /** Tests shorten the waits for the server; the app uses a minute. */
  maxWaitMs?: number;
}

const TOPUP = { mutationKey: ["topup"] } as const;

/**
 * The top-up as one action (F04b's stub for A4b; F07 builds B2–B4 on it): busy from the tap until the server's last
 * answer, then the wallet is refetched — the balance shown is always the server's. Never retried on its own.
 *
 * `isSending(key)`: that create is on its way for the identity that holds the session, from whichever screen. It is
 * the only thing that makes another screen's button busy (D3): once there is a sheet the kept order is the guard, so
 * a sheet or poll that never answers can't lock the app.
 */
export function useTopup({
  api = appApi,
  loadBridge = loadTelebirr,
  pollMs,
  pollLimit,
  maxWaitMs = TOPUP_MAX_WAIT_MS,
}: TopupDeps = {}) {
  const queryClient = useQueryClient();
  useIsMutating(TOPUP); // renders again when one starts or ends, so `isSending` is current
  const isSending = (key: IdempotencyKey) =>
    queryClient
      .getMutationCache()
      .findAll({ ...TOPUP, status: "pending" })
      .some(({ state }) => {
        const sent = state.variables as TopupVariables | undefined;
        return sent?.key === key && sent.as.current();
      });
  const mutation = useMutation({
    ...TOPUP,
    mutationFn: async (variables: TopupVariables) => {
      const until = variables.until ?? deadlineIn(maxWaitMs);
      const bridge = await answerBy(until, () => loadBridge());
      return runTopup({ api, bridge, ...variables, until, pollMs, pollLimit, maxWaitMs });
    },
    // Not awaited: the top-up's outcome must not wait for the balance's refetch (review Q1).
    onSettled: () => void queryClient.invalidateQueries({ queryKey: queryKeys.wallet }),
  });
  return { ...mutation, isSending };
}
