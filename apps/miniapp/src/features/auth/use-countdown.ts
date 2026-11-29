"use client";

import { formatCountdown, remainingMs } from "@drop/core-ts";
import { useNow } from "@drop/ui";
import type { ServerInstant } from "./login-state";

/**
 * The time left until `until` on the server's clock (core-ts, rule 4), off the app's shared second ticker: `ms` (0 once
 * passed, or with nothing to wait for) and its `m:ss`. Null `ms` in the exported HTML (no running time there).
 */
export function useCountdown(until: ServerInstant | null): { ms: number | null; text: string } {
  const now = useNow(1000);
  if (now === null) return { ms: null, text: "" };
  const ms = until
    ? remainingMs({ deadlineMs: until.atMs, clientNowMs: now, serverOffsetMs: until.offsetMs })
    : 0;
  return { ms, text: formatCountdown(ms) };
}
