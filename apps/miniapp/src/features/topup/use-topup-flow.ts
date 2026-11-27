"use client";

import {
  meQuery,
  queryKeys,
  toProblem,
  walletQuery,
  type ApiClient,
  type Schemas,
} from "@drop/api";
import type { TelebirrBridge } from "@drop/telebirr";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useActingAs } from "../../lib/acting-as";
import { answerBy, deadlineIn } from "../../lib/answer-by";
import { api as appApi, session as appSession } from "../../lib/api";
import { ownerOf } from "../../lib/owner";
import type { Session } from "../../lib/session";
import {
  pendingTopups as appPendingTopups,
  type OwnerTopups,
  type PendingTopup,
  type PendingTopups,
} from "./pending-topup";
import {
  TOPUP_MAX_WAIT_MS,
  TOPUP_POLL_ANSWER_MS,
  checkTopup,
  endsOrder,
  useTopup,
} from "./use-topup";

export interface TopupFlowDeps {
  api?: ApiClient;
  session?: Session;
  /** Where a top-up telebirr may still pay is kept (the app: this tab's sessionStorage). */
  topups?: PendingTopups;
  loadBridge?: () => Promise<TelebirrBridge>;
  /** The polling (the app: 1 s × 60) and the longest wait for the server (the app: a minute). */
  pollMs?: number;
  pollLimit?: number;
  maxWaitMs?: number;
}

/** What B2 says under its button: why the last tap didn't end in B4 or G4 (plan D1, D5, D6). */
export type TopupNote = "pending" | "error" | "final";

/** Which step the sheet shows. Every one comes from the server's answer about the order, never from the sheet's. */
export type TopupStep =
  | { step: "pick"; note?: TopupNote }
  /** Refused BALANCE_CAP: `roomSantim` is the room the wallet's read after the refusal said (review Q1, M1). */
  | { step: "pick"; note: "cap"; roomSantim: number }
  /** PAID, but not in the balance yet (`notCreditedReason`): no "added" (plan D6). */
  | { step: "pick"; note: "paidWaiting"; amountSantim: number }
  /** B4: PAID and credited; both amounts are the order's. */
  | { step: "done"; amountSantim: number; balanceSantim: number }
  /** G4: the server said FAILED or EXPIRED. */
  | { step: "failed"; amountSantim: number };

/** The button's action while there is one: checking, or a top-up of that amount on its way (F04d D2). */
export interface TopupAction {
  check: boolean;
  amountSantim: number;
}

/** The step the server's last word about an order leads to. `kept`: the order is still written down. */
function stepFor(order: Schemas["TopupOrder"], kept: boolean): TopupStep {
  if (order.status === "PAID") {
    return order.notCreditedReason === null && order.balanceAfterSantim !== null
      ? { step: "done", amountSantim: order.amountSantim, balanceSantim: order.balanceAfterSantim }
      : { step: "pick", note: "paidWaiting", amountSantim: order.amountSantim };
  }
  if (order.status === "FAILED" || order.status === "EXPIRED") {
    return { step: "failed", amountSantim: order.amountSantim };
  }
  // Still PENDING: kept, and the button checks it. A cancelled sheet released it: the priced button.
  return kept ? { step: "pick", note: "pending" } : { step: "pick" };
}

const stillKept = (topups: OwnerTopups, order: Schemas["TopupOrder"]) =>
  topups.get()?.orderId === order.id;

/**
 * B2's top-up from a sheet, without a join (F07b plan D2–D6): `start(amount)` orders exactly that amount, `check(order)`
 * only looks at the kept one. Built on `useTopup` and the owner's one record (F04d) the way Detail's A4b is, so a top-up
 * started on one screen is the one every other screen shows. `shown()` says whether the sheet is still open: closed
 * during the create, no telebirr sheet opens (F04d Q3). `onPaid` runs on the server's PAID, for the screen to read
 * what moved (the waiting room asks the socket again, plan D7).
 */
export function useTopupFlow({
  signedIn,
  shown,
  onPaid,
  deps = {},
}: {
  signedIn: boolean;
  shown: () => boolean;
  onPaid?: () => void;
  deps?: TopupFlowDeps;
}) {
  const {
    api = appApi,
    session = appSession,
    topups: pending = appPendingTopups,
    loadBridge,
    pollMs,
    pollLimit,
    maxWaitMs = TOPUP_MAX_WAIT_MS,
  } = deps;
  const queryClient = useQueryClient();
  const acting = useActingAs(session);
  const topup = useTopup({ api, loadBridge, pollMs, pollLimit, maxWaitMs });
  // `/me` changes only through the app's own writes, which invalidate it.
  const me = useQuery({ ...meQuery(api), enabled: signedIn, staleTime: Infinity });
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const latest = useRef({ shown, onPaid });
  useEffect(() => {
    latest.current = { shown, onPaid };
  });

  // The label, amount and handler come from the order itself, kept or running, and only its owner's (F04d D2).
  const owner = signedIn ? me.data?.userId : undefined;
  const own = owner ? pending.of(owner) : null;
  const record = useSyncExternalStore(
    pending.subscribe,
    () => own?.record() ?? null,
    () => null,
  );
  const kept = record && "orderId" in record ? record : null;
  // Only a create locks another screen (D3): once there is a sheet, the order is the guard.
  const creating = record && "key" in record && topup.isSending(record.key) ? record : null;
  /** This sheet's check or top-up, before the top-up itself runs. */
  const [preparing, setPreparing] = useState<TopupAction | null>(null);
  const [state, setState] = useState<TopupStep>({ step: "pick" });
  const busy = preparing !== null || topup.isPending || creating !== null;
  const action: TopupAction | null =
    preparing ??
    (topup.isPending
      ? { check: false, amountSantim: topup.variables.amountSantim }
      : creating
        ? { check: false, amountSantim: creating.amountSantim }
        : kept
          ? { check: true, amountSantim: kept.amountSantim }
          : null);
  /** The tap's screen and identity still hold (F04c K4). */
  const here = () => mounted.current && acting.current();
  const paid = () => latest.current.onPaid?.();

  /**
   * "Check again", the button without an amount (rule 7): it can't order or open telebirr's sheet. PAID → B4, FAILED or
   * EXPIRED → G4, a 404 (not this user's order) → the priced button; anything else keeps the order. What the server
   * said is recorded even if the sheet is gone by then.
   */
  const check = async (order: PendingTopup) => {
    if (busy || !own) return;
    const until = deadlineIn(maxWaitMs);
    setPreparing({ check: true, amountSantim: order.amountSantim });
    let look: Schemas["TopupOrder"] | "gone" | null = null;
    try {
      look = await answerBy(until, (signal) => checkTopup(api, order.orderId, acting, signal));
    } catch (error) {
      if (toProblem(error).code === "NOT_FOUND") look = "gone";
    }
    if (look === "gone" || (look && endsOrder(look.status))) own.release(order.orderId);
    // Not through `useTopup`, so its refetch is this one's. Any answer can move the room: an ended order no longer
    // holds its amount of it (review Q2), and PAID moves the balance.
    if (look !== null && acting.current()) {
      void queryClient.invalidateQueries({ queryKey: queryKeys.wallet });
    }
    if (look !== "gone" && look?.status === "PAID" && acting.current()) paid();
    if (!here()) return;
    setPreparing(null);
    if (look === "gone") return setState({ step: "pick" });
    setState(look ? stepFor(look, stillKept(own, look)) : { step: "pick", note: "pending" });
  };

  /** The wallet's room as the server says it now, or null without an answer (a read of its own, not the cache's). */
  const readRoom = async (): Promise<number | null> => {
    try {
      const wallet = await answerBy(deadlineIn(TOPUP_POLL_ANSWER_MS), () =>
        queryClient.fetchQuery({ ...walletQuery(api), staleTime: 0 }),
      );
      return Number.isSafeInteger(wallet.topupRoomSantim) ? wallet.topupRoomSantim : null;
    } catch {
      return null;
    }
  };

  /**
   * The priced button and G4's retry: a top-up of exactly the amount shown, or nothing.
   * 1. Whose it is: unreadable → nothing is started (review Q3).
   * 2. An order kept meanwhile → nothing new: the button now reads "Check again".
   * 3. The create is written down, or nothing is sent (Q5). Then the top-up, and the step its answer leads to.
   */
  const start = async (amountSantim: number) => {
    if (busy) return;
    const until = deadlineIn(maxWaitMs);
    setPreparing({ check: false, amountSantim });
    const whose = await ownerOf(queryClient, api, acting, until).catch(() => null);
    if (!here()) return;
    setPreparing(null);
    if (!whose) return setState({ step: "pick", note: "error" });
    const topups = pending.of(whose);
    if (topups.get()) return setState({ step: "pick" });
    const sending = topups.opening();
    if (sending && topup.isSending(sending.key)) return;
    const key = topups.begin(amountSantim);
    if (!key) return setState({ step: "pick", note: "error" });
    // An old note isn't left up while this one runs; G4 stays until its retry's answer.
    setState((was) => (was.step === "pick" ? { step: "pick" } : was));
    // `mutateAsync`, not `mutate`'s callbacks: those are dropped once this sheet unmounts (TanStack), and the PAID that
    // lands after `started` routed the user on must still reach `onPaid` (review L1). The screen only follows `here()`.
    topup
      .mutateAsync({
        key,
        amountSantim,
        as: acting,
        pending: topups,
        onScreen: () => mounted.current && latest.current.shown(),
        until,
      })
      .then(
        ({ order }) => {
          if (order.status === "PAID" && acting.current()) paid();
          if (!here()) return;
          setState(stepFor(order, stillKept(topups, order)));
        },
        async (error: unknown) => {
          if (!here()) return;
          const { code } = toProblem(error);
          if (code !== "BALANCE_CAP") {
            return setState({
              step: "pick",
              note: code === "TOPUP_CLOSED_FINAL_PHASE" ? "final" : "error",
            });
          }
          // The refusal proves the cached room wrong: say what fits only from a read after it (review Q1, M1).
          setPreparing({ check: false, amountSantim });
          const room = await readRoom();
          if (!here()) return;
          setPreparing(null);
          setState(
            room === null
              ? { step: "pick", note: "error" }
              : { step: "pick", note: "cap", roomSantim: room },
          );
        },
      );
  };

  return {
    state,
    /** Back to B2: "Change amount", or a new opening of the sheet. Never while an action runs. */
    pick: () => {
      if (!busy) setState({ step: "pick" });
    },
    busy,
    action,
    kept,
    start,
    check,
  };
}
