// What the live room's bottom bar shows, from the server's state only (F06 plan D3). Pure: no React, no clock — the
// caller passes the time left at the shared tick. Every amount is santim from the server or the drop's ladder.
import { feeFor, limitCheck } from "@drop/core-ts";
import type { Connection, Snapshot } from "@drop/live";
import type { StatusLineProps } from "@drop/ui";
import { presetFor } from "../join/preset";
import type { UserState } from "./user-state";

export interface RoomInput {
  readonly status: Snapshot["status"];
  readonly connection: Connection;
  /** Time left on the server's clock at the last tick; null when there is nothing to count yet. */
  readonly remainingMs: number | null;
  /** `snapshot.isRegistered`: the socket's word, until the user's own state answers. */
  readonly isRegisteredOnSocket: boolean;
  readonly leaderHandle: string | null;
  readonly ladderSantim: readonly number[];
  readonly maxSpendSantim: number;
  readonly phaseIndex: number | null;
  readonly phaseCount: number;
  readonly user: UserState | null;
  /** The user's handle from `GET /me`; null until it answers. */
  readonly myHandle: string | null;
  /** "Use free bids first?" (PRD §7: default yes; F06d asks). */
  readonly freeTokensFirst: boolean;
  /** One of this user's bids is in flight, or its 201 isn't in the user state yet (F06b B5, B6). */
  readonly sending: boolean;
}

/**
 * The bid button's state without its callbacks. `ready` / `back` carry the bid number sent with that fee (AC 6), and
 * `free` when a free bid token pays it (F06b B14).
 */
export type RoomButton =
  | { state: "ready" | "back"; feeSantim: number; bidNumber: number; free?: true }
  | { state: "sending" }
  | { state: "topup"; amountSantim: number }
  | { state: "topup"; paused: true }
  | { state: "allused"; maxBids: number }
  | { state: "leading" | "daily" | "monthly" | "off" | "ended" | "syncing" | "paused" };

/** The line under the button: a `live.*` key and its amounts in santim. */
export type RoomHint =
  | { key: "next"; feeSantim: number; thenSantim: number }
  | { key: "nextLast"; feeSantim: number }
  | { key: "hintAll"; maxSpendSantim: number }
  /** "2 free bids left · otherwise ETB 10": the fee the balance pays when no token is usable (contract). */
  | { key: "hintFree"; count: number; feeSantim: number }
  | { key: "hintLeading" | "hintTopup" | "finalTopupPaused" | "hintOff" | "hintLoading" };

export interface RoomSpend {
  readonly bidsLeft: number;
  readonly spentSantim: number;
  readonly maxSpendSantim: number;
  readonly today: { spentSantim: number; limitSantim: number };
}

export type RoomState =
  | { kind: "spectator" }
  | {
      kind: "player";
      button: RoomButton;
      /** null: no line (no user state yet, or the server's two answers don't agree yet). */
      status: StatusLineProps | null;
      hint: RoomHint | null;
      spend: RoomSpend | null;
      /** "See my limits" (C9c). */
      limitsLink: boolean;
    };

const RUNNING = new Set<Snapshot["status"]>(["LIVE", "PAUSED"]);

/**
 * Leading only when both server answers agree: the user state says so and the snapshot's leader is the user (plan
 * D2). The status line, the button and the leader row all read this.
 */
export function isLeading(
  user: Pick<UserState, "isLeader"> | null,
  leaderHandle: string | null,
  myHandle: string | null,
): boolean {
  return user !== null && user.isLeader && myHandle !== null && leaderHandle === myHandle;
}

/**
 * C2: while a bid is in flight `sending` wins over every other state until the server answers (F03b note), with the
 * status line as it was and "The button stays locked until we confirm".
 */
export function roomState(input: RoomInput): RoomState {
  const state = stateOf(input);
  if (!input.sending || state.kind !== "player") return state;
  return { ...state, button: { state: "sending" }, hint: { key: "hintLoading" } };
}

function stateOf(input: RoomInput): RoomState {
  const { user, ladderSantim } = input;
  if (user ? !user.isRegistered : !input.isRegisteredOnSocket) return { kind: "spectator" };

  const spend: RoomSpend | null = user && {
    bidsLeft: Math.max(0, ladderSantim.length - user.bidsUsed),
    spentSantim: user.spentSantim,
    maxSpendSantim: input.maxSpendSantim,
    today: { spentSantim: user.todaySpentSantim, limitSantim: user.dailyLimitSantim },
  };
  const play = (
    button: RoomButton,
    status: StatusLineProps | null,
    hint: RoomHint | null = null,
    limitsLink = false,
  ): RoomState => ({ kind: "player", button, status, hint, spend, limitsLink });

  const ended =
    !RUNNING.has(input.status) ||
    (input.status === "LIVE" && input.remainingMs !== null && input.remainingMs <= 0);
  if (ended) return play({ state: "ended" }, { status: "ended" });
  if (input.connection === "stale" || input.connection === "offline") {
    return play({ state: "off" }, { status: "offline" }, { key: "hintOff" });
  }
  if (input.status === "PAUSED") return play({ state: "paused" }, { status: "paused" });
  // Without the user's handle (GET /me) the leader can't be told from someone else: wait for it, never "outbid by"
  // the user's own handle (L1).
  if (!user || (user.isLeader && input.myHandle === null)) return play({ state: "syncing" }, null);

  const leading = isLeading(user, input.leaderHandle, input.myHandle);
  if (leading) return play({ state: "leading" }, { status: "leading" }, { key: "hintLeading" });

  const { nextBidNumber: bidNumber, nextFeeSantim: feeSantim } = user;
  if (bidNumber === null || feeSantim === null) {
    const maxBids = ladderSantim.length;
    return play(
      { state: "allused", maxBids },
      { status: "allUsed", maxBids },
      // "the ETB 168 max" only when it is the max: a token bid leaves the spend under it (D4).
      user.spentSantim === input.maxSpendSantim
        ? { key: "hintAll", maxSpendSantim: input.maxSpendSantim }
        : null,
    );
  }

  // A usable free token pays the bid: it moves no money and counts toward no limit (contract POST /bids).
  const tokenPays = input.freeTokensFirst && user.freeTokens > 0;
  const limit = limitCheck({
    dailyLimitSantim: user.dailyLimitSantim,
    todaySpentSantim: user.todaySpentSantim,
    monthlyLimitSantim: user.monthlyLimitSantim,
    monthSpentSantim: user.monthSpentSantim,
    chargeSantim: tokenPays ? 0 : feeSantim,
  });
  if (limit === "LIMIT_REACHED_DAILY") {
    return play(
      { state: "daily" },
      { status: "daily", limitSantim: user.dailyLimitSantim },
      null,
      true,
    );
  }
  if (limit === "LIMIT_REACHED_MONTHLY") {
    return play(
      { state: "monthly" },
      { status: "monthly", limitSantim: user.monthlyLimitSantim },
      null,
      true,
    );
  }

  if (!tokenPays && user.balanceSantim < feeSantim) {
    const finalPhase = input.phaseIndex !== null && input.phaseIndex === input.phaseCount - 1;
    return play(
      finalPhase
        ? { state: "topup", paused: true }
        : { state: "topup", amountSantim: presetFor(feeSantim - user.balanceSantim) },
      { status: "topup", balanceSantim: user.balanceSantim, nextFeeSantim: feeSantim },
      { key: finalPhase ? "finalTopupPaused" : "hintTopup" },
    );
  }

  const thenSantim = feeFor(bidNumber + 1, ladderSantim);
  const hint: RoomHint = tokenPays
    ? { key: "hintFree", count: user.freeTokens, feeSantim }
    : thenSantim === null
      ? { key: "nextLast", feeSantim }
      : { key: "next", feeSantim, thenSantim };
  const free = tokenPays ? { free: true as const } : {};
  if (user.bidsUsed === 0) {
    return play({ state: "ready", feeSantim, bidNumber, ...free }, { status: "notYet" }, hint);
  }
  const other =
    input.leaderHandle !== null && input.myHandle !== null && input.leaderHandle !== input.myHandle;
  return play(
    { state: "back", feeSantim, bidNumber, ...free },
    other ? { status: "outbid", by: input.leaderHandle! } : null,
    hint,
  );
}
