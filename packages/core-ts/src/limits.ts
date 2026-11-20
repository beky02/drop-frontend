// Spending limits (PRD §7.2), the same rule as drop-backend's app/core/limits.py and limits_cases.csv: entry
// fees count, daily is checked before monthly, and a charge that lands exactly on a limit is allowed.
import { assertNonNegativeInteger } from "./guards";

/** `"OK"` or the contract's error code for the limit the charge would pass. */
export type LimitCheck = "OK" | "LIMIT_REACHED_DAILY" | "LIMIT_REACHED_MONTHLY";

export interface LimitInput {
  dailyLimitSantim: number;
  todaySpentSantim: number;
  monthlyLimitSantim: number;
  monthSpentSantim: number;
  chargeSantim: number;
}

/**
 * Whether a charge fits today's and this month's limits. `chargeSantim` is what the action would add to the
 * spend counters (an entry fee or a bid's fee); whether a free-token bid counts at all is the server's rule, so
 * the screen that calls this (F06) decides when. For display only: the server decides every charge.
 */
export function limitCheck({
  dailyLimitSantim,
  todaySpentSantim,
  monthlyLimitSantim,
  monthSpentSantim,
  chargeSantim,
}: LimitInput): LimitCheck {
  // Only these five: a caller may spread the API's `Limits` (with its pending fields) into the input.
  assertNonNegativeInteger("dailyLimitSantim", dailyLimitSantim);
  assertNonNegativeInteger("todaySpentSantim", todaySpentSantim);
  assertNonNegativeInteger("monthlyLimitSantim", monthlyLimitSantim);
  assertNonNegativeInteger("monthSpentSantim", monthSpentSantim);
  assertNonNegativeInteger("chargeSantim", chargeSantim);
  if (todaySpentSantim + chargeSantim > dailyLimitSantim) return "LIMIT_REACHED_DAILY";
  if (monthSpentSantim + chargeSantim > monthlyLimitSantim) return "LIMIT_REACHED_MONTHLY";
  return "OK";
}
