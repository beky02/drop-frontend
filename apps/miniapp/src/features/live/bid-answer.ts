// What the live room shows after a bid's answer (design-spec §6, F06b plan B4, B10, B12). Pure: no React, no clock.
import { ApiError, toProblem, type Schemas } from "@drop/api";

export type BidAnswer =
  /** 201: "Bid #5 placed. ETB 10 · you're leading" (C3). */
  | { kind: "placed"; bidNumber: number; feeSantim: number; seq: number }
  /** C8's toast, with the seconds when the server sent `lateByMs` (optional in the contract). */
  | { kind: "tooLate"; lateByMs: number | null }
  /** "Price updated — tap again", and the state refetched. */
  | { kind: "feeChanged" }
  /** Paid bidding switched off: "never charged" (a 409). */
  | { kind: "flagOff" }
  /** G6 until `breakUntil` (the problem's). */
  | { kind: "onBreak"; breakUntil: string | null }
  /** G6 until `me.excludedUntil`. */
  | { kind: "excluded" }
  /**
   * Refused, and nothing says an earlier send of this tap got through: not placed, never charged. Also the 409s the
   * room's state answers (C4, C9a–c, ended, spectator): a live `you` outranks the refetch until the next one, so the
   * room may not change, and a tap must never go unanswered (review S1).
   */
  | { kind: "failed" }
  /** The bid may or may not have gone: "We couldn't confirm your bid." */
  | { kind: "unknown" }
  /** The app answers it (A1, `CONSENT_REQUIRED`): no toast. */
  | { kind: "quiet" };

export type BidOutcome =
  | { ok: true; accepted: Schemas["BidAccepted"] }
  | {
      ok: false;
      error: unknown;
      /** One of this tap's sends left and got no answer (NETWORK, a 5xx without `Retry-After`): it may have bid. */
      unanswered: boolean;
    };

/**
 * A bid's answer as the room shows it. A 409 is the key's first decision (contract: final, replayed to a resend,
 * never charged), so it is shown whatever came before — except `FLAG_OFF`, which may answer before the replay. Any
 * other refusal is evaluated again on every send (401, 403, 404, 422, 429, 503), so after a send that got no answer
 * it doesn't say that one didn't bid (B4).
 */
export function bidAnswerOf(outcome: BidOutcome): BidAnswer {
  if (outcome.ok) {
    // Every bid is paid from the balance (ADR-F09: sent with `useFreeToken: false`), so `paidWith` isn't read.
    const { bidNumber, feeSantim, seq } = outcome.accepted;
    return { kind: "placed", bidNumber, feeSantim, seq };
  }
  const { error, unanswered } = outcome;
  if (!(error instanceof ApiError)) return { kind: "unknown" }; // a bug: can't say
  const problem = toProblem(error);
  switch (problem.code) {
    case "NETWORK":
      return { kind: "unknown" };
    case "TOO_LATE":
      return { kind: "tooLate", lateByMs: problem.lateByMs ?? null };
    case "FEE_CHANGED":
      return { kind: "feeChanged" };
    case "ON_BREAK":
      return { kind: "onBreak", breakUntil: problem.breakUntil ?? null };
    case "EXCLUDED":
      return { kind: "excluded" };
    case "FLAG_OFF":
      return unanswered ? { kind: "unknown" } : { kind: "flagOff" };
    case "UNKNOWN":
      // A server's answer without a contract code (any status: a 5xx without Retry-After may have committed the bid; the
      // busy 503, 0.13.20: not decided within the ceiling, is a timeout, which O26 keeps `liveRoom.refused` from; F31b,
      // the PM) never says "not charged". Only a refusal inside the client (no status: nothing was sent) is "not placed".
      if (problem.status !== undefined) return { kind: "unknown" };
      return unanswered ? { kind: "unknown" } : { kind: "failed" };
    case "CONSENT_REQUIRED":
      // A1 opens (the app's QueryClient); a 403 isn't stored, so after an unanswered send it may have bid (C1).
      return unanswered ? { kind: "unknown" } : { kind: "quiet" };
    default:
      // Any other 409 is the key's first decision (C4, C9a–c, ended: the room's state shows it too). NOT_AVAILABLE_YET
      // (live mode's gate, F23) sent nothing: failed, or unknown after an earlier unanswered send.
      if ("status" in problem && problem.status === 409) return { kind: "failed" };
      return unanswered ? { kind: "unknown" } : { kind: "failed" };
  }
}

/** "0.4 s": one decimal, rounded up (never "0 s" for a bid that was late), for display only (B10). */
export function lateSeconds(lateByMs: number): number {
  return Math.max(1, Math.ceil(lateByMs / 100)) / 10;
}
