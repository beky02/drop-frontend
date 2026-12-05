"use client";

import { formatEtb, toEthiopian, type CalendarDate } from "@drop/core-ts";
import { useCallback } from "react";
import { useFormatter, useLocale, useTranslations } from "use-intl";
import { TIME_ZONE } from "./provider";

/**
 * Every visible string: `const t = useT("live"); t("bid", { fee: etb(feeSantim) })`. Keys are checked against
 * the English messages at compile time (`app-config.ts`), and `pnpm check` keeps Amharic in step.
 */
export const useT = useTranslations;

/**
 * `etb(125000)` → `ETB 1,250` in the current locale (CLAUDE.md rule 3). Messages never write "ETB" themselves:
 * `{fee}`, `{max}`, `{balance}`… take this (F02b plan, C2).
 */
export function useFormatEtb(): (santim: number) => string {
  const locale = useLocale();
  return useCallback((santim: number) => formatEtb(santim, locale), [locale]);
}

/** `num(2140)` → `2,140` in the current locale: a count shown on its own (A3's "Joined" stat), never money. */
export function useFormatNumber(): (value: number) => string {
  const formatter = useFormatter();
  return useCallback((value: number) => formatter.number(value), [formatter]);
}

/**
 * The app's date formats, always in Addis Ababa time (the provider's `TIME_ZONE`), never the phone's zone:
 * `startsAt` "Nov 21, 8:00 PM" (a drop's start — a date and a time, no "today" worked out from the phone's clock),
 * `day` "Nov 21", `time` "8:41:02 PM" (a bid's server time in the public log, F10b), `clock` "8:00 PM".
 */
const DATE_FORMATS = {
  startsAt: { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" },
  day: { month: "short", day: "numeric" },
  time: { hour: "numeric", minute: "2-digit", second: "2-digit" },
  /** "8:00 PM": a time of day alone, 12-hour (02-rules §15; F32a's "starts at {time}"). */
  clock: { hour: "numeric", minute: "2-digit", hour12: true },
  /** "Mon": a weekday alone (F34a's day headings). */
  weekday: { weekday: "short" },
  /** "Nov": a month alone (F34a's day headings). */
  month: { month: "short" },
  /**
   * "Fri, Nov 28, 7:30 PM": an absolute day with its weekday, for a message read later (G6's shared message; the owner,
   * 29 Nov 2026: "Fri 28 Nov, 7:30 PM"), in each locale's own order.
   */
  shareDay: {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  },
} as const satisfies Record<string, Intl.DateTimeFormatOptions>;

/** `formatDate(drop.startAt, "startsAt")` → `Nov 21, 8:00 PM` in the current locale, in Addis time. */
export function useFormatDate(): (iso: string, format: keyof typeof DATE_FORMATS) => string {
  const formatter = useFormatter();
  return useCallback(
    (iso: string, format: keyof typeof DATE_FORMATS) =>
      formatter.dateTime(new Date(iso), DATE_FORMATS[format]),
    [formatter],
  );
}

/** Addis Ababa's calendar date of an instant (the provider's `TIME_ZONE`; the phone's zone never counts). */
const addisDay = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "numeric",
  day: "numeric",
});
function calendarDay(ms: number): CalendarDate {
  const parts = Object.fromEntries(addisDay.formatToParts(ms).map((p) => [p.type, p.value]));
  return { year: Number(parts.year), month: Number(parts.month), day: Number(parts.day) };
}
const DAY_MS = 86_400_000;
const daysBetween = (from: CalendarDate, to: CalendarDate) =>
  Math.round(
    (Date.UTC(to.year, to.month - 1, to.day) - Date.UTC(from.year, from.month - 1, from.day)) /
      DAY_MS,
  );

/**
 * A drop's day alone, for V3's row-card tag (docs/drop-handoff-v3/FRONTEND.md §5.2; F77): the date line's word (Today,
 * Tomorrow, Yesterday), the short weekday within the week ahead ("Sat", "ቅዳሜ"), else the day ("Nov 21"). In Addis
 * time; `nowMs` is the server-offset clock's now, as for {@link useDateLine}.
 */
export function useDayWord(): (iso: string, nowMs: number) => string {
  const formatter = useFormatter();
  const t = useTranslations("common");
  return useCallback(
    (iso: string, nowMs: number) => {
      const at = new Date(iso);
      const diff = daysBetween(calendarDay(nowMs), calendarDay(at.getTime()));
      if (diff === 0) return t("dateToday");
      if (diff === 1) return t("dateTomorrow");
      if (diff === -1) return t("dateYesterday");
      return formatter.dateTime(at, diff > 1 && diff < 7 ? DATE_FORMATS.weekday : DATE_FORMATS.day);
    },
    [formatter, t],
  );
}

/**
 * The date line (05-design-system §7.8, F24a): a relative word (Today, Tomorrow, Yesterday) or the date, then the
 * 12-hour time, all in Addis time: `dateLine(drop.startAt, nowMs)` → "Tomorrow, 7:30 PM" / "ነገ 7:30 ከሰዓት";
 * `{ ethiopian: true }` adds "· Hidar 17, 2019 E.C." / "· ኅዳር 17 ቀን 2019 ዓ.ም.". `nowMs` is the server-offset
 * clock's now (core-ts `serverNowMs`), never the phone's: the caller passes it.
 */
export function useDateLine(): (
  iso: string,
  nowMs: number,
  options?: { ethiopian?: boolean },
) => string {
  const formatter = useFormatter();
  const t = useTranslations("common");
  return useCallback(
    (iso: string, nowMs: number, { ethiopian = false }: { ethiopian?: boolean } = {}) => {
      const at = new Date(iso);
      const day = calendarDay(at.getTime());
      const diff = daysBetween(calendarDay(nowMs), day);
      const word =
        diff === 0
          ? t("dateToday")
          : diff === 1
            ? t("dateTomorrow")
            : diff === -1
              ? t("dateYesterday")
              : formatter.dateTime(at, DATE_FORMATS.day);
      // The time never leaves its AM/PM (or ከሰዓት) at a line's end: a no-break space after its digits (F42, F12d Q5:
      // the inbox's fix, for every date line).
      const line = t("dateLine", {
        day: word,
        time: formatter.dateTime(at, { hour: "numeric", minute: "2-digit", hour12: true }),
      }).replace(/(\d{1,2}:\d{2}) /g, "$1\u00a0");
      if (!ethiopian) return line;
      const eth = toEthiopian(day);
      // Day and year as written, never grouped ("2019", not "2,019").
      const ethiopianDate = t("dateEthiopian", {
        month: t(`ethMonth.${eth.month}` as "ethMonth.1"),
        day: String(eth.day),
        year: String(eth.year),
      });
      return t("dateWithEthiopian", { date: line, ethiopian: ethiopianDate });
    },
    [formatter, t],
  );
}
