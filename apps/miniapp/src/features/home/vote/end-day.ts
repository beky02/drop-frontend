"use client";

// "voting ends {day}" (FRONTEND §2 item 9; F81 plan D5): the long weekday when the poll ends within the next 6 Addis
// days, today included ("Sunday", "እሑድ" from Intl), else the day ("Dec 13"). In Addis time, never the phone's zone;
// `nowMs` is the server minute (`useServerMinuteNow`), as for the cards' day words.
import { serverNowMs } from "@drop/core-ts";
import { TIME_ZONE, useFormatDate, useLocale } from "@drop/i18n";
import { useNow } from "@drop/ui";
import { useCallback, useMemo } from "react";
import { useHomeOffset } from "../server-offset";

/**
 * The server clock's now to the minute (the pong's offset, else the shared lists'; the phone's before any), on the
 * shared ticker: card-parts' `useServerMinute`, restated here because importing card-parts into this lazy chunk
 * regrouped the chunks every route loads first (+0.4–0.6 kB each, over the 290 kB gate).
 */
export function useServerMinuteNow(fallbackMs: number): number {
  const now = useNow(60_000);
  const offset = useHomeOffset();
  return now === null ? fallbackMs : serverNowMs({ clientNowMs: now, serverOffsetMs: offset ?? 0 });
}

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
