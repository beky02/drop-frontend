"use client";

import { formatEtb } from "@drop/core-ts";
import { useCallback } from "react";
import { useFormatter, useLocale, useTranslations } from "use-intl";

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
 * `day` "Nov 21", `time` "8:41:02 PM" (a bid's server time in the public log, F10b).
 */
const DATE_FORMATS = {
  startsAt: { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" },
  day: { month: "short", day: "numeric" },
  time: { hour: "numeric", minute: "2-digit", second: "2-digit" },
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
