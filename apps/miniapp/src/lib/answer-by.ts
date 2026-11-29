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
    // At the deadline's timer, or earlier by `abortOverdue()` when that timer was throttled (a hidden page).
    controller.signal.addEventListener("abort", () => reject(noAnswer()), { once: true });
    timer = setTimeout(() => controller.abort(), left);
  });
  open.set(controller, deadline);
  try {
    return await Promise.race([run(controller.signal), late]);
  } finally {
    clearTimeout(timer);
    open.delete(controller);
  }
}

/** Every `answerBy` still waiting, by its deadline (F04f SEC1). */
const open = new Map<AbortController, Deadline>();

/**
 * Aborts every `answerBy` whose deadline has passed on either clock, though its timer hasn't fired (timers are throttled
 * on a hidden page). The session calls it right before a request is sent again after a refresh, so a request whose
 * deadline passed meanwhile reads aborted and is never sent late (F04f SEC1).
 */
export function abortOverdue(): void {
  for (const [controller, deadline] of open) if (passed(deadline)) controller.abort();
}
