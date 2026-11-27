"use client";

// Home's "Recent winners" (F26a): the latest winners side by side, each to its result. Only once the list has
// arrived with someone in it: a failed or empty read hides the section and nothing else (F26 Scope).
import { useT } from "@drop/i18n";
import { useId } from "react";
import { useWinners, type HomeDeps } from "./home-data";
import { SectionHeader } from "./section-header";
import { WinnerCard } from "./winner-card";

/** How many winners the strip shows (the boards' three, and a couple more to scroll to). */
export const STRIP_WINNERS = 5;

export function WinnersStrip(deps: HomeDeps) {
  const t = useT("home");
  const id = useId();
  const winners = useWinners(deps);
  const items = winners.data?.items ?? [];
  if (items.length === 0) return null;
  return (
    <section aria-labelledby={id} className="mt-s-10">
      <SectionHeader id={id} title={t("winners")} seeAllHref="/winners/" />
      <ul className="-mx-page-x mt-s-5 flex gap-s-5 overflow-x-auto px-page-x pb-s-2">
        {items.slice(0, STRIP_WINNERS).map((winner) => (
          <li key={winner.dropId} className="flex">
            <WinnerCard winner={winner} />
          </li>
        ))}
      </ul>
    </section>
  );
}
