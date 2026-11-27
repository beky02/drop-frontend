import { ApiError } from "@drop/api";

declare const DEADLINE: unique symbol;

/**
 * When a wait must end (F04f A4, review L1), held on two clocks: the monotonic one (`performance.now()`), which the
 * phone's settings can't move back, and the wall clock (`Date.now()`), which keeps running while a WebView is asleep
 * (the monotonic clock stands still in a suspend). It has passed as soon as either clock says so: moving the clock back
 * can't stretch it, and a sleep can't either; at worst a wall clock moved forward ends it early (never late). Opaque:
 * read it only through {@link msLeft} and {@link passed}, never with `Date.now()` arithmetic.
 */
export type Deadline = { readonly mono: number; readonly wall: number; readonly [DEADLINE]: true };

/** The deadline `ms` from now. */
export const deadlineIn = (ms: number): Deadline =>
  ({ mono: performance.now() + ms, wall: Date.now() + ms }) as Deadline;

/** How long is left before the deadline, in ms (≤ 0 once it has passed): the nearer of the two clocks' answers. */
export const msLeft = (deadline: Deadline): number =>
  Math.min(deadline.mono - performance.now(), deadline.wall - Date.now());

/** Whether the deadline has passed on either clock. */
export const passed = (deadline: Deadline): boolean => msLeft(deadline) <= 0;

/** The sooner of two deadlines. */
export const earliest = (a: Deadline, b: Deadline): Deadline => (msLeft(a) <= msLeft(b) ? a : b);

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
  const left = msLeft(deadline);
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
