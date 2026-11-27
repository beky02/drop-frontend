import { toProblem } from "@drop/api";
import { presetFor } from "./preset";

/** Where the join flow is: a sheet over Detail, or a page in place of Detail's content (plan decision 5). */
export type JoinView =
  | { view: "none" }
  /** A4. `note`: why the last tap was refused, said in the sheet. */
  | { view: "pay"; note?: "daily" | "monthly" | "failed" }
  /**
   * A4b, from the server's `INSUFFICIENT_FUNDS`. `amountSantim` is the amount picked on this screen (a chip, or
   * G4's "Change amount" of this user's failed one). What the button shows while there is an order comes from the
   * order itself (F04d D2).
   */
  | {
      view: "low";
      shortfallSantim?: number;
      amountSantim: number;
      /** The last top-up didn't start; `topupCap`: refused BALANCE_CAP (F07b, gate Q4 c). */
      note?: "topupError" | "topupCap";
    }
  /** G4: the top-up of `amountSantim` was `FAILED` or `EXPIRED`. */
  | { view: "paymentFailed"; shortfallSantim?: number; amountSantim: number }
  /** The Joined sheet. */
  | { view: "joined" }
  /** G3: no answer (after the automatic resend). */
  | { view: "offline" }
  /** The generic error: an answer without a code, a 401, or a 429 too long to wait for. The outcome is unknown. */
  | { view: "unknown" }
  /**
   * G6: `ON_BREAK` with the problem's `breakUntil`, or `EXCLUDED` (`excluded`, no end in the problem: the page reads
   * `/me.excludedUntil`, F10a D3).
   */
  | { view: "onBreak"; breakUntil: string | null; excluded: boolean };

/**
 * The view after a join failed (design-spec §6). `JOIN_CLOSED` leaves the sheets (the page shows G5 or "opens at");
 * `CONSENT_REQUIRED` too (the app QueryClient sends the user to A1).
 */
export function viewAfterJoinError(error: unknown): JoinView {
  const problem = toProblem(error);
  switch (problem.code) {
    case "NETWORK":
      return { view: "offline" };
    case "UNKNOWN":
    case "UNAUTHENTICATED": // checked before the replay: an earlier attempt may have charged (F04c K5)
    case "RATE_LIMITED":
      return { view: "unknown" };
    case "INSUFFICIENT_FUNDS":
      return {
        view: "low",
        shortfallSantim: problem.shortfallSantim,
        amountSantim: presetFor(problem.shortfallSantim),
      };
    case "JOIN_CLOSED":
    case "CONSENT_REQUIRED":
      return { view: "none" };
    case "ON_BREAK":
      return { view: "onBreak", breakUntil: problem.breakUntil ?? null, excluded: false };
    case "EXCLUDED":
      return { view: "onBreak", breakUntil: null, excluded: true };
    case "LIMIT_REACHED_DAILY":
      return { view: "pay", note: "daily" };
    case "LIMIT_REACHED_MONTHLY":
      return { view: "pay", note: "monthly" };
    default:
      return { view: "pay", note: "failed" };
  }
}

/**
 * V2's view of a join that didn't succeed (F27a; F27b's sheet reads it). The 409s come in drop-backend's order, so the
 * code is the first that applied (contract 0.13.5).
 */
export type JoinRefusal =
  /** ENTRY_FEE_ACK_REQUIRED: show the one-time tick (and refetch `/me`). */
  | { view: "tick" }
  /** INSUFFICIENT_FUNDS: the low state (phase 1: the demo line; phase 2: a top-up, F04g). */
  | { view: "low"; shortfallSantim?: number }
  /** JOIN_CLOSED: the page shows the result or the paused bar, from the drop's status. */
  | { view: "closed" }
  /** ON_BREAK (safer play): until `breakUntil`. */
  | { view: "onBreak"; breakUntil: string | null }
  /** LIMIT_REACHED_DAILY / _MONTHLY (safer play). */
  | { view: "limit"; which: "daily" | "monthly" }
  /** An error banner: FLAG_OFF, EXCLUDED, or no such drop. */
  | { view: "refused"; code: "FLAG_OFF" | "EXCLUDED" | "NOT_FOUND" | "FORBIDDEN" }
  /** No answer: the outcome is unknown (G3), Try again with the same key. */
  | { view: "offline" }
  /** An answer without a code, a final 429 or busy 503, a 401: Try again with the same key. */
  | { view: "unknown" }
  /** CONSENT_REQUIRED: the app's QueryClient sends the user to A1; the sheet shows nothing more. */
  | { view: "none" }
  /** Any other coded answer: "couldn't add you", try again later. */
  | { view: "failed" };

/**
 * The view, and whether "nothing was charged" may be said (design-spec §6, O26): only for an answer that stored
 * nothing — a coded refusal or a 429 — and only when no earlier send may have charged (`mayHaveCharged`, the join's).
 * No answer, an answer without a code (the busy 503 too: another join is under way), a 422 (the key may hold an
 * answer), a 401 or a 403 (checked before the replay) never say it.
 */
export function joinRefusal(
  error: unknown,
  mayHaveCharged = false,
): JoinRefusal & { nothingCharged: boolean } {
  const problem = toProblem(error);
  const said = (view: JoinRefusal, storedNothing = true) => ({
    ...view,
    nothingCharged: storedNothing && !mayHaveCharged,
  });
  switch (problem.code) {
    case "NETWORK":
      return said({ view: "offline" }, false);
    case "UNKNOWN":
      // Any answer without a code may have acted. The contract's busy 503 (INTERNAL, with Retry-After) changed nothing
      // itself, but it means another join of this user to this drop is under way, which may charge (review M3).
      return said({ view: "unknown" }, false);
    case "VALIDATION":
      // On a join, the key was used for a different request: it may hold a stored answer, a 201 included (review M1).
      return said({ view: "unknown" }, false);
    case "RATE_LIMITED":
      return said({ view: "unknown" });
    case "UNAUTHENTICATED":
      return said({ view: "unknown" }, false);
    case "CONSENT_REQUIRED":
      return said({ view: "none" }, false);
    case "ENTRY_FEE_ACK_REQUIRED":
      return said({ view: "tick" });
    case "INSUFFICIENT_FUNDS":
      return said({ view: "low", shortfallSantim: problem.shortfallSantim });
    case "JOIN_CLOSED":
      return said({ view: "closed" });
    case "ON_BREAK":
      return said({ view: "onBreak", breakUntil: problem.breakUntil ?? null });
    case "LIMIT_REACHED_DAILY":
      return said({ view: "limit", which: "daily" });
    case "LIMIT_REACHED_MONTHLY":
      return said({ view: "limit", which: "monthly" });
    case "FLAG_OFF":
    case "EXCLUDED":
    case "NOT_FOUND":
      return said({ view: "refused", code: problem.code });
    case "FORBIDDEN":
      return said({ view: "refused", code: "FORBIDDEN" }, false);
    default:
      return said({ view: "failed" });
  }
}
