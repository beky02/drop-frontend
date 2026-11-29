// What the live room's bid bar and leader block show, from the server's state only (F06 plan D3; V2 in F28a). Pure:
// no React, no clock — the caller passes the time left at the shared tick. Every amount is santim from the server or
// the drop's ladder.
import { feeFor, limitCheck } from "@drop/core-ts";
import type { Connection, Snapshot } from "@drop/live";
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
  /** Bids each player may make (the view's: `you.maxBids`, else the snapshot's, else the ladder's length). */
  readonly maxBids: number | null;
  readonly phaseIndex: number | null;
  readonly phaseCount: number;
  readonly user: UserState | null;
  /** The user's handle from `GET /me`; null until it answers. */
  readonly myHandle: string | null;
  /**
   * The user state is the socket's `you`, newer than the snapshot's last bid: a `you` may come up to 200 ms before the
   * `bid` it follows (contract), so the two answers can disagree for that long.
   */
  readonly youAhead: boolean;
  /** One of this user's bids is in flight, or its 201 isn't in the user state yet (F06b B5, B6). */
  readonly sending: boolean;
  /** The bid in flight has passed the decision ceiling + 1 s: "Still checking your bid…" (O26, F28a). */
  readonly checking: boolean;
  /** `GET /wallet`'s `topupRoomSantim`: the most the wallet takes now; null until it answers (F06c D3). */
  readonly topupRoomSantim: number | null;
  /** `/config`'s `flags.topup` (phase 2): off, a low balance shows the demo line (O30, §2.9). */
  readonly topup: boolean;
  /** `/config`'s `flags.saferPlay`: off, no daily or monthly limit state (O20, §2.10). */
  readonly saferPlay: boolean;
}

/**
 * The bid button's state without its callbacks. `ready` / `back` carry the bid number sent with that fee (AC 6); the
 * balance pays every bid (ADR-F09). `demoLow` (phase 1): the balance can't pay the next fee, disabled. Phase 2's
 * `topup` carries the quick top-up chips and the one the button names (F06c D1–D3); `paused` (the final phase) and
 * `full` (the wallet's room can't cover the shortfall) offer nothing.
 */
export type RoomButton =
  | { state: "ready" | "back"; feeSantim: number; bidNumber: number }
  | { state: "sending" | "checking" }
  | { state: "demoLow"; feeSantim: number }
  | { state: "topup"; amountSantim: number; chipsSantim: readonly number[] }
  | { state: "topup"; paused: true }
  | { state: "topup"; full: true }
  | { state: "allused"; maxBids: number }
  | { state: "leading" | "daily" | "monthly" | "off" | "ended" | "syncing" | "paused" };

/** The line under the button, with its amounts in santim. */
export type RoomHint =
  | { key: "hBid"; thenSantim: number; maxBids: number }
  | { key: "hBack"; thenSantim: number }
  | { key: "nextLast"; feeSantim: number }
  | { key: "hintAll"; maxSpendSantim: number }
  | { key: "topupStatus"; balanceSantim: number; feeSantim: number }
  | { key: "hLead" | "hLoad" | "hCheck" | "hintTopup" | "finalTopupPaused" | "topupFull" };

/** The leader block's line for this user (the board's tones): from the server's two answers only (rule 2). */
export type RoomTone =
  | { kind: "joined"; feeSantim: number }
  | { kind: "outbid" }
  | { kind: "leading" }
  | { kind: "low"; demo: boolean; feeSantim: number }
  | { kind: "allUsed"; maxBids: number }
  | { kind: "limit"; daily: boolean; limitSantim: number };

export interface RoomSpend {
  readonly bidsLeft: number;
  readonly maxBids: number;
  readonly spentSantim: number;
  readonly maxSpendSantim: number;
}

/**
 * "Today ETB 246 of your ETB 300 limit" (04-screens F1's near limit, V1's C11): safer play only, from 80 % of the daily
 * limit (`near`), `at` from 100 %. Integer comparisons on the server's amounts.
 */
export interface RoomToday {
  readonly spentSantim: number;
  readonly limitSantim: number;
  readonly level: "near" | "at";
}

export type RoomState =
  | { kind: "spectator" }
  | {
      kind: "player";
      button: RoomButton;
      /** null: no line (no user state yet, the server's two answers don't agree yet, or a drop state the bar says). */
      tone: RoomTone | null;
      hint: RoomHint | null;
      spend: RoomSpend | null;
      /** The today line, only with safer play on (design-spec §2.10: hidden in phase 1, the code stays). */
      today: RoomToday | null;
      /** "See my limits" (C9c), only with safer play on. */
      limitsLink: boolean;
    };

function todayOf(user: UserState): RoomToday | null {
  const { todaySpentSantim: spentSantim, dailyLimitSantim: limitSantim } = user;
  if (spentSantim >= limitSantim) return { spentSantim, limitSantim, level: "at" };
  if (spentSantim * 5 >= limitSantim * 4) return { spentSantim, limitSantim, level: "near" };
  return null;
}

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
  // Past the decision ceiling + 1 s: still locked, "Still checking your bid…" (O26); never "not charged" here.
  return input.checking
    ? { ...state, button: { state: "checking" }, hint: { key: "hCheck" } }
    : { ...state, button: { state: "sending" }, hint: { key: "hLoad" } };
}

function stateOf(input: RoomInput): RoomState {
  const { user, ladderSantim } = input;
  if (user ? !user.isRegistered : !input.isRegisteredOnSocket) return { kind: "spectator" };

  const maxBids = input.maxBids ?? ladderSantim.length;
  const spend: RoomSpend | null = user && {
    bidsLeft: Math.max(0, maxBids - user.bidsUsed),
    maxBids,
    spentSantim: user.spentSantim,
    maxSpendSantim: input.maxSpendSantim,
  };
  const today = user && input.saferPlay ? todayOf(user) : null;
  const play = (
    button: RoomButton,
    tone: RoomTone | null,
    hint: RoomHint | null = null,
    limitsLink = false,
  ): RoomState => ({ kind: "player", button, tone, hint, spend, today, limitsLink });

  // The server's status ends a drop whatever the socket; its clock only while the socket speaks: a silent socket's held
  // deadline isn't the drop's (a bid in the silence moved it), so that is off, not ended (F12c L1).
  if (!RUNNING.has(input.status)) return play({ state: "ended" }, null);
  if (input.connection === "stale" || input.connection === "offline")
    return play({ state: "off" }, null);
  if (input.status === "LIVE" && input.remainingMs !== null && input.remainingMs <= 0)
    return play({ state: "ended" }, null);
  if (input.status === "PAUSED") return play({ state: "paused" }, null);
  // Without the user's handle (GET /me) the leader can't be told from someone else: wait for it, never "outbid by"
  // the user's own handle (L1).
  if (!user || (user.isLeader && input.myHandle === null)) return play({ state: "syncing" }, null);
  // The user's `you` says they lead, ahead of the public `bid` it follows: the two answers don't agree yet. Locked and
  // no line, never "outbid" by the leader the user's own bid just replaced (review L1). A REST state isn't ahead: a
  // stale `isLeader` there falls through to the snapshot's word.
  if (user.isLeader && input.youAhead && input.leaderHandle !== input.myHandle) {
    return play({ state: "syncing" }, null);
  }

  const leading = isLeading(user, input.leaderHandle, input.myHandle);
  if (leading) return play({ state: "leading" }, { kind: "leading" }, { key: "hLead" });

  const { nextBidNumber: bidNumber, nextFeeSantim: feeSantim } = user;
  if (bidNumber === null || feeSantim === null) {
    // "All bids used" and "max reached" are one condition (max spend = entry + the ladder, plan D7).
    return play(
      { state: "allused", maxBids },
      { kind: "allUsed", maxBids },
      // "the ETB 168 max" only when the server's spend is the max, never assumed (D4).
      user.spentSantim === input.maxSpendSantim
        ? { key: "hintAll", maxSpendSantim: input.maxSpendSantim }
        : null,
    );
  }

  if (input.saferPlay) {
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
        { kind: "limit", daily: true, limitSantim: user.dailyLimitSantim },
        null,
        true,
      );
    }
    if (limit === "LIMIT_REACHED_MONTHLY") {
      return play(
        { state: "monthly" },
        { kind: "limit", daily: false, limitSantim: user.monthlyLimitSantim },
        null,
        true,
      );
    }
  }

  if (user.balanceSantim < feeSantim) {
    const status: RoomHint = {
      key: "topupStatus",
      balanceSantim: user.balanceSantim,
      feeSantim,
    };
    // Phase 1 (no top-ups, O30): the disabled "Not enough demo balance" and the demo line; nothing to tap.
    if (!input.topup) {
      return play({ state: "demoLow", feeSantim }, { kind: "low", demo: true, feeSantim }, status);
    }
    const tone: RoomTone = { kind: "low", demo: false, feeSantim };
    const finalPhase = isFinalPhase(input.phaseIndex, input.phaseCount);
    // No top-ups in the final phase (design-spec §8.6, PRD §7.2): no chips, nothing to tap.
    if (finalPhase)
      return play({ state: "topup", paused: true }, tone, { key: "finalTopupPaused" });
    // The quick chips within the server's room, never above it; before `/wallet` answers the server's 409 guards
    // (F07b M1). The button names the smallest chip that covers the shortfall: "rounded up to a preset, at most what
    // the wallet allows" (F06c D3). None within the room covers it: nothing offered, as A4b (F07b M2, review M4).
    const shortfall = feeSantim - user.balanceSantim;
    const room =
      input.topupRoomSantim === null ? TOPUP_MAX_SANTIM : topupLimit(input.topupRoomSantim);
    const chipsSantim = chipsWithin(A4B_PRESETS_SANTIM, room);
    const amountSantim = chipsSantim.find((amount) => amount >= shortfall) ?? null;
    if (amountSantim === null)
      return play({ state: "topup", full: true }, tone, { key: "topupFull" });
    return play({ state: "topup", amountSantim, chipsSantim }, tone, { key: "hintTopup" });
  }

  const thenSantim = feeFor(bidNumber + 1, ladderSantim);
  if (user.bidsUsed === 0) {
    return play(
      { state: "ready", feeSantim, bidNumber },
      { kind: "joined", feeSantim },
      thenSantim === null ? { key: "nextLast", feeSantim } : { key: "hBid", thenSantim, maxBids },
    );
  }
  const other =
    input.leaderHandle !== null && input.myHandle !== null && input.leaderHandle !== input.myHandle;
  return play(
    { state: "back", feeSantim, bidNumber },
    other ? { kind: "outbid" } : null,
    thenSantim === null ? { key: "nextLast", feeSantim } : { key: "hBack", thenSantim },
  );
}
