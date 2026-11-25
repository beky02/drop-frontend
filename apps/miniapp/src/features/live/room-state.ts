// What the live room's bottom bar shows, from the server's state only (F06 plan D3). Pure: no React, no clock — the
// caller passes the time left at the shared tick. Every amount is santim from the server or the drop's ladder.
import { feeFor, limitCheck } from "@drop/core-ts";
import type { Connection, Snapshot } from "@drop/live";
import type { StatusLineProps } from "@drop/ui";
import { A4B_PRESETS_SANTIM } from "../join/preset";
import { TOPUP_MAX_SANTIM, chipsWithin, topupLimit } from "../topup/amounts";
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
  /** One of this user's bids is in flight, or its 201 isn't in the user state yet (F06b B5, B6). */
  readonly sending: boolean;
  /** `GET /wallet`'s `topupRoomSantim`: the most the wallet takes now; null until it answers (F06c D3). */
  readonly topupRoomSantim: number | null;
}

/**
 * The bid button's state without its callbacks. `ready` / `back` carry the bid number sent with that fee (AC 6); the
 * balance pays every bid (ADR-F09). C9a's `topup` carries the quick top-up chips and the one the button names (F06c
 * D1–D3); `paused` (the final phase) and `full` (the wallet's room can't cover the shortfall) offer nothing.
 */
export type RoomButton =
  | { state: "ready" | "back"; feeSantim: number; bidNumber: number }
  | { state: "sending" }
  | { state: "topup"; amountSantim: number; chipsSantim: readonly number[] }
  | { state: "topup"; paused: true }
  | { state: "topup"; full: true }
  | { state: "allused"; maxBids: number }
  | { state: "leading" | "daily" | "monthly" | "off" | "ended" | "syncing" | "paused" };

/** The line under the button: a `live.*` key and its amounts in santim. */
export type RoomHint =
  | { key: "next"; feeSantim: number; thenSantim: number }
  | { key: "nextLast"; feeSantim: number }
  | { key: "hintAll"; maxSpendSantim: number }
  | {
      key:
        "hintLeading" | "hintTopup" | "finalTopupPaused" | "topupFull" | "hintOff" | "hintLoading";
    };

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
 * The drop's last phase, when no top-up may be offered (design-spec §8.6, PRD §7.2). The one rule for the bar and the
 * open top-up sheet (review L1/Q3).
 */
export function isFinalPhase(phaseIndex: number | null, phaseCount: number): boolean {
  return phaseIndex !== null && phaseIndex === phaseCount - 1;
}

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
      // "the ETB 168 max" only when the server's spend is the max, never assumed (D4).
      user.spentSantim === input.maxSpendSantim
        ? { key: "hintAll", maxSpendSantim: input.maxSpendSantim }
        : null,
    );
  }

  // The balance pays every bid (ADR-F09), so the fee counts toward the limits.
  const limit = limitCheck({
    dailyLimitSantim: user.dailyLimitSantim,
    todaySpentSantim: user.todaySpentSantim,
    monthlyLimitSantim: user.monthlyLimitSantim,
    monthSpentSantim: user.monthSpentSantim,
    chargeSantim: feeSantim,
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

  if (user.balanceSantim < feeSantim) {
    const status: StatusLineProps = {
      status: "topup",
      balanceSantim: user.balanceSantim,
      nextFeeSantim: feeSantim,
    };
    const finalPhase = isFinalPhase(input.phaseIndex, input.phaseCount);
    // No top-ups in the final phase (design-spec §8.6, PRD §7.2): no chips, nothing to tap.
    if (finalPhase)
      return play({ state: "topup", paused: true }, status, { key: "finalTopupPaused" });
    // The quick chips within the server's room, never above it; before `/wallet` answers the server's 409 guards
    // (F07b M1). The button names the smallest chip that covers the shortfall: "rounded up to a preset, at most what
    // the wallet allows" (F06c D3). None within the room covers it: nothing offered, as A4b (F07b M2, review M4).
    const shortfall = feeSantim - user.balanceSantim;
    const limit =
      input.topupRoomSantim === null ? TOPUP_MAX_SANTIM : topupLimit(input.topupRoomSantim);
    const chipsSantim = chipsWithin(A4B_PRESETS_SANTIM, limit);
    const amountSantim = chipsSantim.find((amount) => amount >= shortfall) ?? null;
    if (amountSantim === null)
      return play({ state: "topup", full: true }, status, { key: "topupFull" });
    return play({ state: "topup", amountSantim, chipsSantim }, status, { key: "hintTopup" });
  }

  const thenSantim = feeFor(bidNumber + 1, ladderSantim);
  const hint: RoomHint =
    thenSantim === null ? { key: "nextLast", feeSantim } : { key: "next", feeSantim, thenSantim };
  if (user.bidsUsed === 0) {
    return play({ state: "ready", feeSantim, bidNumber }, { status: "notYet" }, hint);
  }
  const other =
    input.leaderHandle !== null && input.myHandle !== null && input.leaderHandle !== input.myHandle;
  return play(
    { state: "back", feeSantim, bidNumber },
    other ? { status: "outbid", by: input.leaderHandle! } : null,
    hint,
  );
}
