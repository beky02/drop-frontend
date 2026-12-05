"use client";

// A drop's day alone, for V3's row-card tag (docs/drop-handoff-v3/FRONTEND.md §5.2; F77 plan D4): the date line's word
// (Today, Tomorrow, Yesterday: `common`'s), the short weekday within the week ahead ("Sat", "ቅዳሜ"), else the day ("Nov
// 21"). In Addis time, never the phone's zone; `nowMs` is the server-offset clock's now, as for `useDateLine`. Home's
// own, so no other page's first load carries it.
import { TIME_ZONE, useFormatDate, useT } from "@drop/i18n";
import { useCallback } from "react";

/** Addis Ababa's calendar date of an instant, as `YYYY-MM-DD` (en-CA's order). */
const addisDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const DAY_MS = 86_400_000;
/** Whole days since the epoch of an instant's Addis date. */
const dayNumber = (ms: number) => Date.parse(`${addisDate.format(ms)}T00:00:00Z`) / DAY_MS;

export function useDayWord(): (iso: string, nowMs: number) => string {
  const formatDate = useFormatDate();
  const common = useT("common");
  return useCallback(
    (iso: string, nowMs: number) => {
      const diff = dayNumber(Date.parse(iso)) - dayNumber(nowMs);
      if (diff === 0) return common("dateToday");
      if (diff === 1) return common("dateTomorrow");
      if (diff === -1) return common("dateYesterday");
      return formatDate(iso, diff > 1 && diff < 7 ? "weekday" : "day");
    },
    [formatDate, common],
  );
}
