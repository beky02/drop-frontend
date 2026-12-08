"use client";

// "Start a business" on Home (F83 plan D2; FRONTEND §2 item 7, §4 item 7, §9): the heading with See all, the sub-line
// (its rules sentence from `/config` `defaultDrop`, the owner's "default terms" call, only while every kit shown is on
// those terms: else the first sentence alone), the kits' big cards 300 px wide in a sideways row (live first, then by start, up to 6),
// and "Coming next…" under it. No kits, or a list not read yet or failed (the product list shows that state): no
// section. The kits come from Home's two list reads (kinds.ts), so the row reads nothing.
import type { ApiClient, Schemas } from "@drop/api";
import { useFormatEtb, useT } from "@drop/i18n";
import { useId } from "react";
import { useDefaultDrop } from "../../config/use-default-drop";
import { api as appApi } from "../../lib/api";
import { merged } from "../drops/drops-filter";
import { stillToPlay } from "../drops/ended-statuses";
import type { DropList } from "./drop-list";
import { KitCard } from "./kit-card";
import { SectionHeader } from "./section-header";

/** At most this many kits on Home (BACKEND §3: "max 6"). */
export const HOME_KITS = 6;

/** The kits still to play, live first then by start (each list's own order; a drop in both: the live copy). */
export function kitsToShow(
  live: Schemas["DropSummary"][] | undefined,
  upcoming: Schemas["DropSummary"][] | undefined,
): Schemas["DropSummary"][] {
  return merged((live ?? []).filter(stillToPlay), (upcoming ?? []).filter(stillToPlay)).slice(
    0,
    HOME_KITS,
  );
}

/**
 * The sub-line: "Win a whole kit…", then "Same rules: {fee} to join, max {max}." from `/config` `defaultDrop` only while
 * it's true of every kit shown (each kit's own entry and max are the default's: the owner keeps public drops on the
 * default terms, but admin sets each drop's). No answer, a free default drop or a kit on other terms: the first sentence.
 */
export function SubLine({
  api,
  kits,
  className = "mt-s-1 text-caption text-text-3",
}: {
  api: ApiClient;
  kits: Schemas["DropSummary"][];
  /** The desktop Home's 16/24 line (F93); the phone's caption by default. */
  className?: string;
}) {
  const t = useT("home");
  const etb = useFormatEtb();
  const terms = useDefaultDrop(api);
  const fee = terms.data?.entryFeeSantim;
  const max = terms.data?.maxSpendSantim;
  const sameTerms = kits.every((kit) => kit.entryFeeSantim === fee && kit.maxSpendSantim === max);
  const rules =
    fee !== undefined && max !== undefined && fee > 0 && sameTerms
      ? ` ${t("kits.rules", { fee: etb(fee), max: etb(max) })}`
      : "";
  return (
    <p className={className}>
      {t("kits.sub")}
      {rules}
    </p>
  );
}

export function KitsRow({
  live,
  upcoming,
  guest,
  api = appApi,
}: {
  live: DropList;
  upcoming: DropList;
  guest: boolean;
  api?: ApiClient;
}) {
  const t = useT("home");
  const id = useId();
  if (live.data === undefined || upcoming.data === undefined) return null;
  const kits = kitsToShow(live.data.items, upcoming.data.items);
  if (kits.length === 0) return null;
  return (
    <section aria-labelledby={id} className="mt-s-10">
      <SectionHeader id={id} title={t("kits.title")} seeAllHref="/drops/" />
      <SubLine api={api} kits={kits} />
      {/* Sideways, edge to edge with the page's padding inside, so the last card peeks (FRONTEND §2 item 7). */}
      <ul className="-mx-page-x mt-s-5 flex gap-s-5 overflow-x-auto px-page-x pb-s-2">
        {kits.map((drop) => (
          <li key={drop.id} className="flex">
            <KitCard drop={drop} guest={guest} />
          </li>
        ))}
      </ul>
      <p className="mt-s-1 text-micro text-text-3">{t("kits.next")}</p>
    </section>
  );
}
