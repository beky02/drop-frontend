// The telebirr mini-app bridge as the app sees it (TDD §2). The real one (./real) wraps telebirr's JS bridge; the
// mock (./mock, the `@drop/telebirr/mock` entry) stands in for it in mock builds and tests.

/**
 * `telebirrPayload` from `POST /wallet/topups` (the contract's opaque object, built and signed by drop-backend).
 * The app passes it to `pay()` as it came and never builds or changes it.
 */
export type TelebirrPayload = Readonly<Record<string, unknown>>;

/**
 * What the payment sheet said when it closed — never whether the money arrived: after any outcome the app polls
 * `GET /wallet/topups/{orderId}` and shows the balance the server returns (TDD §2.2).
 */
export type PayOutcome = "success" | "failed" | "cancelled";

export const PAY_OUTCOMES: readonly PayOutcome[] = ["success", "failed", "cancelled"];

export type TelebirrErrorReason =
  /** No telebirr bridge here: a browser outside the telebirr app. */
  | "unavailable"
  /** The user declined. */
  | "cancelled"
  /** The bridge failed or answered something unreadable. */
  | "failed";

/** A bridge call that didn't give an answer. Its message names the reason only, never a code or a payload. */
export class TelebirrError extends Error {
  readonly reason: TelebirrErrorReason;

  constructor(reason: TelebirrErrorReason, options?: { cause?: unknown }) {
    super(`telebirr: ${reason}`, options);
    this.name = "TelebirrError";
    this.reason = reason;
  }
}

export interface TelebirrBridge {
  /** True inside the telebirr app (a bridge to call). */
  isInTelebirr(): boolean;
  /**
   * A short-lived auth code for `POST /auth/telebirr` (TDD §2.1). Ask for a new one for every sign-in: a code is
   * used once. Never store or log it. Rejects with a TelebirrError.
   */
  getAuthCode(): Promise<string>;
  /** Opens telebirr's payment sheet with the server's payload; resolves to the sheet's outcome. */
  pay(payload: TelebirrPayload): Promise<PayOutcome>;
  /** Closes the mini-app. */
  close(): void;
}
