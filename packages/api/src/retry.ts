// Retry policies for TanStack Query, next to toProblem() (F01 follow-up P5/Q5). A coded answer from the
// server is final: retrying a 404 or a 409 only repeats it.
import { ApiError } from "./problem";

/** True for a request that got no answer, or a 5xx without a contract code. */
function isGlitch(error: unknown, { serverErrors }: { serverErrors: boolean }) {
  if (!(error instanceof ApiError)) return false; // not from the API: a bug, not a glitch
  const { problem } = error;
  if (problem.code === "NETWORK") return true;
  return serverErrors && problem.code === "UNKNOWN" && (problem.status ?? 0) >= 500;
}

/** Queries: up to 2 retries on a network failure or a 5xx; never on a coded answer or a client failure. */
export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  return failureCount < 2 && isGlitch(error, { serverErrors: true });
}

/**
 * Chargeable mutations opt in with `retry: shouldRetryMutation`: one automatic retry, only when fetch got no
 * answer. TanStack re-sends the same variables, so the Idempotency-Key in them is reused. A 5xx is left to
 * the user's "Try again" (isOutcomeUnknown), which must also re-send the same variables.
 *
 * The contract documents a replay for a repeated key only on join ("200 … idempotent replay"); top-up and
 * return opt in once drop-backend documents the same for them (F01b report, Contract requests).
 */
export function shouldRetryMutation(failureCount: number, error: unknown): boolean {
  return failureCount < 1 && isGlitch(error, { serverErrors: false });
}

/**
 * True when a chargeable action may or may not have happened on the server: no usable answer (NETWORK), an
 * answer without a contract code (UNKNOWN, e.g. a gateway 504), or not an API error at all. Keep the action's
 * key: "Try again" re-sends the same variables (`mutate(result.variables)`), it is not a new tap. Only a 2xx
 * or a coded problem ends the action; then the next tap is a new action with a new key.
 *
 * RATE_LIMITED (0.4.0) doesn't end it either: a 429 stored nothing and says nothing about an earlier attempt that
 * may have acted (a NETWORK failure resent once and answered 429), and the same key is always safe to send again.
 */
export function isOutcomeUnknown(error: unknown): boolean {
  if (!(error instanceof ApiError)) return true;
  const { code } = error.problem;
  return code === "NETWORK" || code === "UNKNOWN" || code === "RATE_LIMITED";
}

/** The longest `Retry-After` a busy button waits through on its own; longer, and the user decides (the error shows). */
export const RATE_LIMIT_MAX_WAIT_S = 10;

/**
 * How long to wait before resending a request answered 429 `RATE_LIMITED` (contract 0.4.0: nothing was changed or
 * stored, so the same request — the same Idempotency-Key — may go again after `Retry-After`; never shown as a failure
 * of the action). 1 s when the header is missing; `null` for any other error, or a wait above
 * {@link RATE_LIMIT_MAX_WAIT_S}.
 */
export function rateLimitDelayMs(error: unknown): number | null {
  if (!(error instanceof ApiError) || error.problem.code !== "RATE_LIMITED") return null;
  const seconds = error.problem.retryAfterS ?? 1;
  return seconds <= RATE_LIMIT_MAX_WAIT_S ? seconds * 1000 : null;
}

/**
 * The busy answer's wait in ms (the contract: any operation may answer a problem+json 503 `INTERNAL` with
 * `Retry-After` when briefly busy, and nothing was changed — toProblem's `retryAfterS` is only ever on that answer),
 * read from the status and code, never the `detail`; `null` for any other error, or a wait above
 * {@link RATE_LIMIT_MAX_WAIT_S}.
 */
export function busyDelayMs(error: unknown): number | null {
  if (!(error instanceof ApiError) || error.problem.code !== "UNKNOWN") return null;
  const seconds = error.problem.retryAfterS;
  return seconds !== undefined && seconds <= RATE_LIMIT_MAX_WAIT_S ? seconds * 1000 : null;
}

/**
 * For a write's `retry`: one resend after a short `RATE_LIMITED`, with the same variables (the same key); pair it
 * with `retryDelay: (_, error) => rateLimitDelayMs(error) ?? 0`. Compose with `shouldRetryMutation` where that applies.
 */
export function shouldRetryRateLimited(failureCount: number, error: unknown): boolean {
  return failureCount < 1 && rateLimitDelayMs(error) !== null;
}

/**
 * A keyed write's resend (F41: the join, limits and breaks, support cases, preferences, the rename, the claim): once,
 * with the same variables (so the same Idempotency-Key, CLAUDE.md rule 5), after no answer (fetch got none), a short
 * 429 `RATE_LIMITED`, or the busy 503 (`INTERNAL` with `Retry-After`: nothing changed, 0.13.22's `KeyBusy`). A definitive
 * answer, a gateway's 503 or a long wait never resends: the user's Try again does, with the same key. Pair it with
 * {@link keyedWriteResendDelayMs}. Not for verify and sign-up: 0.13.25 says never to retry once the first answer arrived.
 */
export function resendKeyedWrite(failureCount: number, error: unknown): boolean {
  if (failureCount >= 1) return false;
  return isGlitch(error, { serverErrors: false }) || resendAfterWait(failureCount, error);
}

/**
 * The part of {@link resendKeyedWrite} for a write whose lost answer is the user's to resend (limits and breaks keep the
 * key for the next confirm; preferences): once, after a short 429 or the busy 503 only, with the same key (F41).
 */
export function resendAfterWait(failureCount: number, error: unknown): boolean {
  return failureCount < 1 && (rateLimitDelayMs(error) !== null || busyDelayMs(error) !== null);
}

/** The wait before {@link resendKeyedWrite}'s resend: the 429's or the busy 503's `Retry-After`, else at once. */
export function keyedWriteResendDelayMs(_failureCount: number, error: unknown): number {
  return rateLimitDelayMs(error) ?? busyDelayMs(error) ?? 0;
}
