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
