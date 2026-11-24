import type { Schemas } from "@drop/api";

export type LimitKind = "daily" | "monthly";

/**
 * The most each limit can be set to (contract `PUT /me/limits`: "The maximums are the defaults", ETB 300 a day and
 * ETB 2,000 a month — the schema's `maximum`s). The contract states them only there, so they are kept here in one
 * place and `limit-input.test.ts` checks them against `contracts/openapi.yaml` (F10a plan D6). The server refuses
 * anything above with a 422 either way.
 */
export const LIMIT_MAX_SANTIM: Record<LimitKind, number> = { daily: 30_000, monthly: 200_000 };

/** The API's field for each limit, and for its pending raise. */
export const FIELDS = {
  daily: { limit: "dailyLimitSantim", pending: "pendingDailyLimitSantim" },
  monthly: { limit: "monthlyLimitSantim", pending: "pendingMonthlyLimitSantim" },
} as const;

/**
 * What the user typed, in whole birr, as integer santim: ASCII digits only (no decimals, separators or signs), times
 * 100 in integers. `null` when it isn't a whole amount or too long to be one.
 */
export function wholeEtbToSantim(typed: string): number | null {
  const digits = typed.trim();
  if (!/^\d{1,9}$/.test(digits)) return null;
  return Number(digits) * 100;
}

type LimitsShown = Pick<
  Schemas["Limits"],
  | "dailyLimitSantim"
  | "monthlyLimitSantim"
  | "pendingDailyLimitSantim"
  | "pendingMonthlyLimitSantim"
>;

/**
 * What a new value of one limit would do, by the contract's rules (`PUT /me/limits`), for the sheet's button and notes
 * only — the server decides, and the page shows its answer:
 * - at or below the limit applies now and cancels a pending raise of that limit (`lower`, or `keep` at the limit
 *   itself while a raise is pending; `none` when nothing would change);
 * - above it is a raise: at most the one already pending keeps that one's time (`keepsTime`); any other raise
 *   restarts the wait, which both limits share, so a pending raise of the other limit waits 24 h again
 *   (`restartsOther`).
 */
export function limitChange(
  limits: LimitsShown,
  kind: LimitKind,
  valueSantim: number,
):
  | { kind: "lower"; cancelsPending: number | null }
  | { kind: "keep"; cancelsPending: number }
  | { kind: "none" }
  | { kind: "raise"; keepsTime: boolean; restartsOther: boolean } {
  const current = limits[FIELDS[kind].limit];
  const pending = limits[FIELDS[kind].pending];
  const otherPending = limits[FIELDS[kind === "daily" ? "monthly" : "daily"].pending];
  if (valueSantim < current) return { kind: "lower", cancelsPending: pending };
  if (valueSantim === current) {
    return pending === null ? { kind: "none" } : { kind: "keep", cancelsPending: pending };
  }
  const keepsTime = pending !== null && valueSantim <= pending;
  return { kind: "raise", keepsTime, restartsOther: !keepsTime && otherPending !== null };
}
