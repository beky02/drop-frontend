import { ApiError } from "@drop/api";

/**
 * A point in time on the monotonic clock (`performance.now()`, F04f A4): the phone's wall clock can move back or
 * forward (a user's setting, a network time update), this one can't, so a wait measured on it is never stretched or cut
 * short. Make one with {@link deadlineIn}; never mix it with `Date.now()` (the brand makes that a type error).
 */
export type Deadline = number & { readonly __monotonic: unique symbol };

/** The monotonic clock now, in ms. */
export const monoNow = (): number => performance.now();

/** The deadline `ms` from now on the monotonic clock. */
export const deadlineIn = (ms: number): Deadline => (monoNow() + ms) as Deadline;

/** The sooner of two deadlines. */
export const earliest = (a: Deadline, b: Deadline): Deadline => (a <= b ? a : b);

const noAnswer = () =>
  new ApiError({ code: "NETWORK" }, { cause: new Error("no answer by the deadline") });

/**
 * `run`'s answer, or NETWORK at the deadline (F04d D4): the outcome is unknown, so nothing is released by it.
 * The race is for a wait that ignores the signal (a token refresh that hangs, the bridge's load). The abort is for
 * the request: pass the signal to it, and one still waiting for its token then is never sent.
 */
export async function answerBy<T>(
  deadline: Deadline,
  run: (signal: AbortSignal) => Promise<T>,
): Promise<T> {
  const left = deadline - monoNow();
  if (left <= 0) throw noAnswer();
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(noAnswer());
      controller.abort();
    }, left);
  });
  try {
    return await Promise.race([run(controller.signal), late]);
  } finally {
    clearTimeout(timer);
  }
}
