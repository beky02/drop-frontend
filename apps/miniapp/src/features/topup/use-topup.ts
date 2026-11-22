"use client";

import {
  idempotencyHeader,
  queryKeys,
  unwrap,
  type ApiClient,
  type IdempotencyKey,
  type Schemas,
} from "@drop/api";
import { TelebirrError, type PayOutcome, type TelebirrBridge } from "@drop/telebirr";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { Acting } from "../../lib/acting-as";
import { api as appApi, loadTelebirr } from "../../lib/api";

/** Poll the order every second for at most a minute (F07 spec: 1 s, max 60 s) — by the clock, not by count (perf P3). */
export const TOPUP_POLL_MS = 1000;
export const TOPUP_POLL_LIMIT = 60;
export const TOPUP_MAX_WAIT_MS = 60_000;

export interface TopupVariables {
  /** This top-up's own Idempotency-Key: a new top-up action (G4's "Try again" too) gets a new one. */
  key: IdempotencyKey;
  amountSantim: number;
  /** Whose tap it was: the create, the sheet and every poll are that identity's, or don't happen (F04c K1). */
  as: Acting;
}

export interface TopupResult {
  /** The order as the server last answered: `PAID`, `FAILED`, `EXPIRED`, or still `PENDING` after the last poll. */
  order: Schemas["TopupOrder"];
  /** What telebirr's sheet said — never whether the money arrived (TDD §2.2). */
  sheet: PayOutcome;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * One top-up (TDD §2.2): `POST /wallet/topups` with its key, `bridge.pay()` with the server's `telebirrPayload` as it
 * came, then `GET /wallet/topups/{id}` until the server says something other than `PENDING` — every `pollMs`, for at
 * most `maxWaitMs` (and `pollLimit` polls); once only after the user cancelled the sheet (the server may still know better). A poll without
 * an answer is tried again on the next tick. A refused order (or one without a payload) throws before telebirr opens:
 * nothing can have been paid.
 *
 * After a hand-over (F04c K1) an order just created opens no sheet, and the polling ends with the last answer it got.
 */
export async function runTopup({
  api,
  bridge,
  key,
  amountSantim,
  as,
  pollMs = TOPUP_POLL_MS,
  pollLimit = TOPUP_POLL_LIMIT,
  maxWaitMs = TOPUP_MAX_WAIT_MS,
}: TopupVariables & {
  api: ApiClient;
  bridge: TelebirrBridge;
  pollMs?: number;
  pollLimit?: number;
  maxWaitMs?: number;
}): Promise<TopupResult> {
  const created = await unwrap(
    api.POST("/wallet/topups", {
      params: { header: idempotencyHeader(key) },
      body: { amountSantim },
      middleware: as.middleware,
    }),
  );
  if (!created.telebirrPayload) throw new Error("top-up order without a telebirr payload");
  if (!as.current()) throw new Error("the session handed over before telebirr's sheet opened");
  let sheet: PayOutcome;
  try {
    sheet = await bridge.pay(created.telebirrPayload);
  } catch (error) {
    sheet = error instanceof TelebirrError && error.reason === "cancelled" ? "cancelled" : "failed";
  }
  let order: Schemas["TopupOrder"] = created;
  const polls = sheet === "cancelled" ? 1 : pollLimit;
  // A minute from when the sheet closed: on 3G sixty polls a second apart would take two (perf P3).
  const deadline = Date.now() + maxWaitMs;
  for (let poll = 0; poll < polls; poll += 1) {
    if (poll > 0) {
      if (Date.now() >= deadline) break;
      await sleep(pollMs);
    }
    if (!as.current()) break;
    try {
      order = await unwrap(
        api.GET("/wallet/topups/{orderId}", {
          params: { path: { orderId: created.id } },
          middleware: as.middleware,
        }),
      );
    } catch {
      continue; // no answer this time: the next tick asks again
    }
    if (order.status !== "PENDING") break;
  }
  return { order, sheet };
}

/**
 * One look at an order (`GET /wallet/topups/{orderId}`): before A4b creates another, the one it left PENDING is checked
 * (review M1). Throws like any read (`ApiError`).
 */
export function checkTopup(api: ApiClient, orderId: string, as: Acting) {
  return unwrap(
    api.GET("/wallet/topups/{orderId}", {
      params: { path: { orderId } },
      middleware: as.middleware,
    }),
  );
}

export interface TopupDeps {
  api?: ApiClient;
  loadBridge?: () => Promise<TelebirrBridge>;
  /** Tests shorten the polling; the app uses 1 s × 60. */
  pollMs?: number;
  pollLimit?: number;
}

/**
 * The top-up as one action (F04b's stub for A4b; F07 builds B2–B4 on it): busy from the tap until the server's last
 * answer, then the wallet is refetched — the balance shown is always the server's. Never retried on its own: a failed
 * create paid nothing, and the next tap is a new top-up with a new key.
 */
export function useTopup({
  api = appApi,
  loadBridge = loadTelebirr,
  pollMs,
  pollLimit,
}: TopupDeps = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (variables: TopupVariables) =>
      runTopup({ api, bridge: await loadBridge(), ...variables, pollMs, pollLimit }),
    // Not awaited: the top-up's outcome must not wait for the balance's refetch (review Q1).
    onSettled: () => void queryClient.invalidateQueries({ queryKey: queryKeys.wallet }),
  });
}
