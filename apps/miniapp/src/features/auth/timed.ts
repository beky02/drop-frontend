// An auth answer with the server's clock (F33): openapi-fetch's result as data, or a thrown ApiError — and, either way,
// the server's lead over this device's from the same answer's `X-Server-Time`, for the countdowns.
import { ApiError, toProblem } from "@drop/api";
import { serverOffsetMs } from "./login-state";

type Result<T> = { data?: T; error?: unknown; response: Response };

/** An ApiError that knows the offset of the answer it came from (0 without one, or without an answer). */
export type TimedError = ApiError & { offsetMs?: number };

export async function timed<T>(
  request: Promise<Result<T>>,
): Promise<{ data: T; offsetMs: number }> {
  // The request is already on its way when this runs (`timed(api.POST(…))`): its round trip starts here.
  const sentAtMs = Date.now();
  let result: Result<T>;
  try {
    result = await request;
  } catch (error) {
    throw error instanceof ApiError ? error : new ApiError({ code: "UNKNOWN" }, { cause: error });
  }
  const offsetMs = serverOffsetMs(result.response, sentAtMs, Date.now());
  if (result.response.ok) return { data: result.data as T, offsetMs };
  throw Object.assign(new ApiError(toProblem(result.error, result.response)), { offsetMs });
}

export const offsetOf = (error: unknown): number =>
  (error as TimedError | undefined)?.offsetMs ?? 0;
