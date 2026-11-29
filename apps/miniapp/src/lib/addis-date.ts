"use client";

// One way to write an Addis day (`YYYY-MM-DD`) in a line: I2's "The hash of {date}" (F34b) and I5's report row (F34c).
import { toEthiopian } from "@drop/core-ts";
import { TIME_ZONE, useFormatDate, useLocale, useT } from "@drop/i18n";

/** An Addis `YYYY-MM-DD` as "Nov 28" in en, the Ethiopian month and day in am (as H2's days, F34a). */
export function useAddisDate() {
  const common = useT("common");
  const locale = useLocale();
  const formatDate = useFormatDate();
  return (key: string) => {
    // Noon in Addis: the same calendar day whatever the formatter's zone.
    const noon = `${key}T09:00:00.000Z`;
    if (locale !== "am") return formatDate(noon, "day");
    const [year, month, day] = key.split("-").map(Number) as [number, number, number];
    const eth = toEthiopian({ year, month, day });
    return `${common(`ethMonth.${eth.month}` as "ethMonth.1")} ${eth.day}`;
  };
}

/** The day's parts in Addis time: a server time's calendar day where the daily root counts it (UTC+3, no DST). */
const ADDIS_DAY = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE, // the app's one zone, as the "hash of {date}" heading uses (review Q6)
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** `2026-11-17T21:00:00.000Z` → `2026-11-18`: the Africa/Addis_Ababa day of a server time, as `YYYY-MM-DD`. */
export function addisDay(iso: string): string {
  const parts = Object.fromEntries(
    ADDIS_DAY.formatToParts(new Date(iso)).map((part) => [part.type, part.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
}
