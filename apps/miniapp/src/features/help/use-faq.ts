"use client";

// I5's common questions as both Help pages show them (F34c; F99 moved them here from help-screen.tsx so the desktop
// page asks the same ones by the same rules): the first answer's amounts are the opened drop's (`?code=`) or the default
// drop's, never a literal; no fees answer without its numbers or for a free entry; the demo-money question only with
// `money.demo`; then the search.
import { dropByCodeQuery, normalizeDropCode, type ApiClient } from "@drop/api";
import { useFormatEtb, useT } from "@drop/i18n";
import { useQuery } from "@tanstack/react-query";
import { useDefaultDrop } from "../../config/use-default-drop";
import { DEMO_MONEY, FAQ, FEES_ANSWER, matchesQuery, type FaqIndex } from "./faq";

export interface FaqItem {
  index: FaqIndex;
  question: string;
  /** Null while the fees answer waits for its amounts. */
  answer: string | null;
}

export function useFaq({
  api,
  query,
  demoMoney,
  code,
}: {
  api: ApiClient;
  /** The search typed (the phone's); "" for every question. */
  query: string;
  /** Phase 1's demo money (`/config`'s `money.demo`, the server's answer only): its own question shows. */
  demoMoney: boolean;
  /** The drop Help was opened from (`?code=`): its own figures win over the default drop's (the owner, F25b). */
  code: string | null;
}): FaqItem[] {
  const t = useT("help");
  const etb = useFormatEtb();
  const defaults = useDefaultDrop(api);
  // The opened drop's own answer (`GET /drops/by-code`, the report row's same query and cache): only its figures, never
  // the user's `/me` state or the session's, so a failed `/me` or a settling session can't change them (review Q1).
  const normal = code ? normalizeDropCode(code) : null;
  const opened = useQuery({ ...dropByCodeQuery(api, normal ?? ""), enabled: normal !== null });
  // A code that names no drop (404 → null), or none: the default drop's figures. One that couldn't be read: none (no
  // answer without its numbers), never another drop's in its place. While it is read the answer waits (no swap).
  const noDrop = normal === null || (opened.isSuccess && opened.data === null);
  const waiting = noDrop ? defaults.isPending : opened.isPending;
  const figures = noDrop ? (defaults.data ?? null) : (opened.data ?? null);
  const answerOf = (index: FaqIndex): string | null => {
    if (index !== FEES_ANSWER) return t(`a.${index}`);
    return !waiting && figures
      ? t("a.0", {
          entry: etb(figures.entryFeeSantim),
          max: etb(figures.maxSpendSantim),
        })
      : null;
  };
  // The fees' answer needs its amounts: left out when they can't be read (no answer without its numbers).
  return FAQ.filter((index) => {
    if (index === FEES_ANSWER && !figures && !waiting) return false;
    // A free entry has no entry fee to explain (money review M1; design-spec §8.5).
    if (index === FEES_ANSWER && !waiting && figures?.entryFeeSantim === 0) return false;
    if (index === DEMO_MONEY && !demoMoney) return false;
    return matchesQuery(query, t(`q.${index}`), answerOf(index) ?? "");
  }).map((index) => ({ index, question: t(`q.${index}`), answer: answerOf(index) }));
}
