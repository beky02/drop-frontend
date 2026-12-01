"use client";

import { remainingMs } from "@drop/core-ts";
import { useNow } from "@drop/ui";
import type { ServerInstant } from "./login-state";

/**
 * The time left until `until` on the server's clock (core-ts, rule 4), off the app's shared second ticker: `ms` (0 once
 * passed, or with nothing to wait for). Null in the exported HTML (no running time there). The screens draw it through
 * `useSignInWaitLine` (minutes, or the countdown under one), never as a bare `m:ss` (F48b Q1; F12g, quality QA4).
 */
export function useCountdown(until: ServerInstant | null): { ms: number | null } {
  const now = useNow(1000);
  if (now === null) return { ms: null };
  const ms = until
    ? remainingMs({ deadlineMs: until.atMs, clientNowMs: now, serverOffsetMs: until.offsetMs })
    : 0;
  return { ms };
}
