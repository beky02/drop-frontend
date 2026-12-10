// Each bid's clock in the Winner page's log (F100b, request 029, contract 0.13.47): "0:03 → 0:10", the time left when
// the bid came and the clock right after it. The server's numbers only, shown as the live room's countdown shows them
// (core-ts `formatCountdown`, rounded up: a bid with 0.4 s left reads 0:01, never the 0:00 that ends a drop; plan D1).
import type { Schemas } from "@drop/api";
import { formatCountdown } from "@drop/core-ts";

type Clock = Partial<Pick<Schemas["PublicBid"], "clockLeftMs" | "resetS">>;

/** Red at 0:01 or less (the boards): what reads 0:01 or 0:00, rounded up (plan D2). */
export const RED_CLOCK_MS = 1000;

const whole = (value: number | null | undefined): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0;

/**
 * A bid's clock: `left` from `clockLeftMs`, `after` from max(`clockLeftMs`, `resetS` × 1000) (the contract's rule: a
 * bid never shortens the clock), `red` at 0:01 or less. Null, shown "—", when either member is null (the server can't
 * say: a drop paused before 29 Nov, a seed drop's bid 1) or missing.
 */
export function bidClock({
  clockLeftMs,
  resetS,
}: Clock): { left: string; after: string; red: boolean } | null {
  if (!whole(clockLeftMs) || !whole(resetS)) return null;
  return {
    left: formatCountdown(clockLeftMs),
    after: formatCountdown(Math.max(clockLeftMs, resetS * 1000)),
    red: clockLeftMs <= RED_CLOCK_MS,
  };
}

/**
 * Whether the log shows its Clock column: a loaded row carries the members (null included: "—"). An older server
 * (before 0.13.47, staging until its redeploy) sends neither, and the log reads as it did without the column (plan D3).
 */
export function logHasClocks(rows: readonly Clock[]): boolean {
  return rows.some((row) => row.clockLeftMs !== undefined || row.resetS !== undefined);
}
