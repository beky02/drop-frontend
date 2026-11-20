"use client";

import { formatEtb } from "@drop/core-ts";
import { useCallback } from "react";
import { useLocale, useTranslations } from "use-intl";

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
