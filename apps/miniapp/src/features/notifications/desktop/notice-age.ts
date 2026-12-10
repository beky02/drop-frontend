"use client";

// The panel's short age (F108 plan D2, the owner's board "Desktop · Notifications panel"): "1 min", "2 h", "Yesterday",
// "Mon", then the date. Days are Addis Ababa's (the app's `TIME_ZONE`, never the computer's zone), as the page's date line.
import { TIME_ZONE, useFormatDate, useT } from "@drop/i18n";
import { useCallback } from "react";

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

export type Age =
  | { kind: "min"; n: number }
  | { kind: "hour"; n: number }
  | { kind: "yesterday" }
  | { kind: "weekday" }
  | { kind: "date" };

const addisDay = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "numeric",
  day: "numeric",
});

/** The Addis calendar day of an instant, as a day count (comparable by subtraction). */
function dayNumber(ms: number): number {
  const parts = Object.fromEntries(addisDay.formatToParts(ms).map((p) => [p.type, p.value]));
  return Math.round(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day)) / DAY);
}

/**
 * How old a notice is, by the board's steps: under an hour its minutes (at least 1: a notice from the last seconds, or one
 * a few seconds "ahead" of this computer's clock, is "1 min"); the same day its hours; the day before "yesterday"; within
 * the week its weekday; older its date.
 */
export function noticeAge(createdMs: number, nowMs: number): Age {
  const ago = nowMs - createdMs;
  if (ago < HOUR) return { kind: "min", n: Math.max(1, Math.floor(ago / MIN)) };
  const days = dayNumber(nowMs) - dayNumber(createdMs);
  if (days <= 0) return { kind: "hour", n: Math.floor(ago / HOUR) };
  if (days === 1) return { kind: "yesterday" };
  if (days < 7) return { kind: "weekday" };
  return { kind: "date" };
}

/** `age(notice.createdAt, nowMs)` → "1 min" / "1 ደቂቃ", "2 h", "Yesterday" / "ትላንት", "Mon" / "ሰኞ", "Nov 21". */
export function useNoticeAge(): (iso: string, nowMs: number) => string {
  const t = useT("notifications");
  const common = useT("common");
  const formatDate = useFormatDate();
  return useCallback(
    (iso: string, nowMs: number) => {
      const age = noticeAge(Date.parse(iso), nowMs);
      switch (age.kind) {
        case "min":
          return t("panel.ageMin", { n: age.n });
        case "hour":
          return t("panel.ageHour", { n: age.n });
        case "yesterday":
          return common("dateYesterday");
        case "weekday":
          return formatDate(iso, "weekday");
        case "date":
          return formatDate(iso, "day");
      }
    },
    [t, common, formatDate],
  );
}
