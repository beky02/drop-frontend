"use client";

// "voting ends {day}" (FRONTEND §2 item 9; F81 plan D5): the long weekday when the poll ends within the next 6 Addis
// days, today included ("Sunday", "እሑድ" from Intl), else the day ("Dec 13"). In Addis time, never the phone's zone;
// `nowMs` is the server minute (`useServerMinute`), as for the cards' day words.
import { TIME_ZONE, useFormatDate, useLocale } from "@drop/i18n";
import { useCallback, useMemo } from "react";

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

export function useEndDay(): (iso: string, nowMs: number) => string {
  const locale = useLocale();
  const formatDate = useFormatDate();
  const weekday = useMemo(
    () => new Intl.DateTimeFormat(locale, { timeZone: TIME_ZONE, weekday: "long" }),
    [locale],
  );
  return useCallback(
    (iso: string, nowMs: number) => {
      const ends = Date.parse(iso);
      const days = dayNumber(ends) - dayNumber(nowMs);
      return days >= 0 && days < 7 ? weekday.format(ends) : formatDate(iso, "day");
    },
    [weekday, formatDate],
  );
}
