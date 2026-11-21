"use client";

import { useEffect, useRef, type MouseEvent } from "react";

/** How long a tap blocks the next one, however fast the server answers (a quick double tap is one tap). */
export const TAP_LATCH_MS = 500;

/**
 * The click handler of a button that must not act twice for one tap (`Button`, `BidButton`). While `blocked` (busy,
 * disabled) a tap does nothing; otherwise it calls `action` and latches for {@link TAP_LATCH_MS}, so a double tap
 * acts once even when the caller's `busy` arrives late or the server answers inside it — a second tap would
 * otherwise be a second action with its own idempotency key. A blocked tap also cancels the click's default action,
 * so a `type="submit"` button never submits its form while busy, disabled or latched (Enter included).
 */
export function useTapLatch(action: (() => void) | undefined, blocked: boolean) {
  const latched = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // On unmount — or when React hides the subtree (`<Activity>`) and keeps the refs — drop the latch with its timer,
  // so the button isn't dead when it shows again.
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      latched.current = false;
    },
    [],
  );

  return (event: MouseEvent<HTMLButtonElement>) => {
    if (blocked || latched.current) {
      event.preventDefault(); // no form submit either
      return;
    }
    latched.current = true;
    timer.current = setTimeout(() => {
      latched.current = false;
    }, TAP_LATCH_MS);
    action?.();
  };
}
