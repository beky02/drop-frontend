import type { Schemas } from "@drop/api";

/** What Detail's pinned bar offers (plan decision 1). */
export type DetailCta =
  /** "Join drop · ETB 10" (or "· Free" at 0): opens A4. */
  | { kind: "join"; feeSantim: number }
  /** "Joining opens Nov 19, 8:00 PM": nothing to tap yet. */
  | { kind: "opensAt"; at: string }
  /** Already registered (the server's `isRegistered`): "Go to waiting room". */
  | { kind: "joined" }
  /** POSTPONED: joining is closed for good (0.5.0); no priced button (plan gate G2). */
  | { kind: "postponed" }
  /** Live, paused, or the server answered `JOIN_CLOSED`: G5 "Watch live". */
  | { kind: "closed" }
  /** Over: Detail sends the user to the drop's result. */
  | { kind: "ended" }
  /** Outside telebirr: no session to join with. */
  | { kind: "signIn" };

export interface CtaContext {
  /** A session sends a bearer token (`isRegistered` is in the answer). */
  signedIn: boolean;
  /** The phone's clock: only to say "Joining opens …" before `registrationOpensAt` (contract request 010). */
  nowMs: number;
  /** The last join of this drop was answered `JOIN_CLOSED`. */
  joinClosed: boolean;
}

/**
 * The bar, from the server's drop and the last answer. G5 comes from the status or a `JOIN_CLOSED` answer, never from
 * the phone's clock: a phone that thinks the start has passed still offers the join, and the server decides on the tap.
 * The one comparison with the phone's clock is "opens at": before `registrationOpensAt` nothing is sent — and a
 * `JOIN_CLOSED` then means "not open yet", not "over".
 */
export function detailCta(drop: Schemas["DropDetail"], context: CtaContext): DetailCta {
  switch (drop.status) {
    case "CLOSED":
    case "AWARDED":
    case "NO_WINNER":
    case "FULFILLED":
    case "FORFEITED":
    case "CANCELLED":
      return { kind: "ended" };
    case "LIVE":
    case "PAUSED":
    case "DRAFT": // never sent to users (contract 0.3.0); nothing to join
      return { kind: "closed" };
    case "POSTPONED":
      return { kind: "postponed" };
    case "SCHEDULED":
      if (drop.isRegistered === true) return { kind: "joined" };
      if (context.nowMs < Date.parse(drop.registrationOpensAt)) {
        return { kind: "opensAt", at: drop.registrationOpensAt };
      }
      if (context.joinClosed) return { kind: "closed" };
      if (!context.signedIn) return { kind: "signIn" };
      return { kind: "join", feeSantim: drop.entryFeeSantim };
  }
}

/** V2's sticky bar on Detail (F27a; F27b draws it): what it offers, from the server's drop, the wallet and `/config`. */
export type DetailBar =
  /** "Join · ETB 10": opens the join sheet (pay). */
  | { kind: "join"; feeSantim: number }
  /** "Join live · ETB 10": opens the join sheet (live). */
  | { kind: "joinLive"; feeSantim: number }
  /**
   * The balance can't pay the entry: with top-ups off (phase 1) the owner's demo line and no button; with them on,
   * "Top up & join" (F04g).
   */
  | { kind: "low"; topup: boolean; shortfallSantim: number }
  /** Joined, not started: "Open waiting room", and when it starts. */
  | { kind: "joined"; startAt: string }
  /** Joined and live: "Enter live drop". */
  | { kind: "enterLive" }
  /** Joining hasn't opened: when it does, nothing to tap. */
  | { kind: "opensAt"; at: string }
  /** Joining is closed (live past its deadline, or the server said JOIN_CLOSED): no button, the lobby only. */
  | { kind: "closed" }
  /** Paused: no button, the paused line. */
  | { kind: "paused" }
  /** Over or cancelled: "See the result". */
  | { kind: "ended" }
  /** No session: sign in first. */
  | { kind: "signIn" };

export interface BarContext {
  /** A session sends a bearer token (`isRegistered` is in the answer). */
  signedIn: boolean;
  /** The wallet's balance, or null while it isn't known (then the join is offered: the server decides). */
  balanceSantim: number | null;
  /** `/config`'s `flags.topup`. */
  topupOn: boolean;
  /** The phone's clock: only for "opens at" and the pre-B20 rule when the server sends no `joinOpen`. */
  nowMs: number;
  /** The last join of this drop was answered `JOIN_CLOSED` (until the drop is read again). */
  joinClosed: boolean;
}

const ENDED: ReadonlySet<Schemas["DropStatus"]> = new Set([
  "CLOSED",
  "AWARDED",
  "NO_WINNER",
  "FULFILLED",
  "FORFEITED",
  "CANCELLED",
  // Old drops only (the funding gate, before 0.13.34; a postpone now stays SCHEDULED): final, its result says so.
  "POSTPONED",
]);

/**
 * The bar. The server decides whether joining is open (`joinOpen`, B20: SCHEDULED from `registrationOpensAt`, LIVE
 * before `deadlineAt`); a server that doesn't send it yet closes joins at the start (pre-B20), so then only a scheduled
 * drop past `registrationOpensAt` is open. The fee is always the drop's `entryFeeSantim` (CLAUDE.md rules 3, 7).
 */
export function detailBar(drop: Schemas["DropDetail"], context: BarContext): DetailBar {
  if (ENDED.has(drop.status)) return { kind: "ended" };
  if (drop.status === "PAUSED") return { kind: "paused" };
  if (drop.status === "DRAFT") return { kind: "closed" }; // never sent to users (contract 0.3.0)
  const live = drop.status === "LIVE";
  if (drop.isRegistered === true) {
    return live ? { kind: "enterLive" } : { kind: "joined", startAt: drop.startAt };
  }
  if (!context.signedIn) return { kind: "signIn" };
  const opened = context.nowMs >= Date.parse(drop.registrationOpensAt);
  const open = drop.joinOpen ?? (!live && opened);
  if (!open) {
    return !live && !opened
      ? { kind: "opensAt", at: drop.registrationOpensAt }
      : { kind: "closed" };
  }
  if (context.joinClosed) return { kind: "closed" };
  const fee = drop.entryFeeSantim;
  if (context.balanceSantim !== null && context.balanceSantim < fee) {
    return { kind: "low", topup: context.topupOn, shortfallSantim: fee - context.balanceSantim };
  }
  return live ? { kind: "joinLive", feeSantim: fee } : { kind: "join", feeSantim: fee };
}
