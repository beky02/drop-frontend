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
