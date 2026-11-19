// Retry policies for TanStack Query, next to toProblem() (F01 follow-up P5/Q5). A coded answer from the
// server is final: retrying a 404 or a 409 only repeats it.
import { ApiError } from "./problem";

/** True for a request that got no answer, or a 5xx without a contract code. */
function isGlitch(error: unknown, { serverErrors }: { serverErrors: boolean }) {
  if (!(error instanceof ApiError)) return false; // not from the API: a bug, not a glitch
  const { problem } = error;
  return (
    problem.code === "NETWORK" ||
    (serverErrors && problem.code === "UNKNOWN" && problem.status >= 500)
  );
}

/** Queries: up to 2 retries on a network failure or a 5xx; never on a coded answer. */
export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  return failureCount < 2 && isGlitch(error, { serverErrors: true });
}

/**
 * Chargeable mutations opt in with `retry: shouldRetryMutation`: one retry, only when the request got no
 * answer. TanStack re-sends the same variables, so the Idempotency-Key in them is reused and the server
 * replays the first result if the first attempt did arrive.
 */
export function shouldRetryMutation(failureCount: number, error: unknown): boolean {
  return failureCount < 1 && isGlitch(error, { serverErrors: false });
}
