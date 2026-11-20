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

/** Whether a charge fits today's and this month's limits. For display only: the server decides every charge. */
export function limitCheck(input: LimitInput): LimitCheck {
  for (const [name, value] of Object.entries(input)) assertNonNegativeInteger(name, value);
  const { dailyLimitSantim, todaySpentSantim, monthlyLimitSantim, monthSpentSantim, chargeSantim } =
    input;
  if (todaySpentSantim + chargeSantim > dailyLimitSantim) return "LIMIT_REACHED_DAILY";
  if (monthSpentSantim + chargeSantim > monthlyLimitSantim) return "LIMIT_REACHED_MONTHLY";
  return "OK";
}
