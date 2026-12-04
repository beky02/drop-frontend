/**
 * A double tap's window (F66a, QA2; the PM, 3 Dec 2026: at most ~400 ms): a second touch this soon after "Pay & join" is
 * the same tap, wherever it lands. You're in's way on stays disabled for what is left of it, so a double tap never skips
 * You're in, and a deliberate tap after it always works. A page opened with no Pay tap just before (a reload, a link)
 * never waits.
 */
export const DOUBLE_TAP_MS = 400;

/** When Pay was tapped, on the monotonic clock: the wall clock can jump back (a network time fix; F72, F12h m2). */
let payTappedAt: number | null = null;

/** Detail's Pay, at the tap. */
export function markPayTap(): void {
  payTappedAt = performance.now();
}

/** What is left of the window, in ms: 0 when it has passed or there was no Pay tap; never more than the window. */
export function doubleTapLeft(): number {
  if (payTappedAt === null) return 0;
  return Math.min(DOUBLE_TAP_MS, Math.max(0, payTappedAt + DOUBLE_TAP_MS - performance.now()));
}

/** Tests only: no Pay tap behind the next screen. */
export function forgetPayTap(): void {
  payTappedAt = null;
}
