"use client";

// Home's "They tapped last" (V3, FRONTEND §2 item 8; F77; "Recent winners" in V2): the latest winners side by side,
// each to its result. An answer with no one in it shows "Our first winners will show here" → Fairness; a failed read
// hides the section and nothing else (F26 Scope).
import { useT } from "@drop/i18n";
import { TrophyIcon } from "@drop/ui/kit";
import { useId } from "react";
import { ShellLink } from "../../shell/shell-link";
import { useWinners, type HomeDeps } from "./home-data";
import { SectionHeader } from "./section-header";
import { WinnerCard } from "./winner-card";

/** No winner yet (FRONTEND §2 item 8): the promise that every win will be public, to Fairness. */
export function FirstWinners({ className = "mt-s-5" }: { className?: string }) {
  const t = useT("home");
  return (
    <ShellLink
      href="/fairness/"
      className={`${className} flex items-center gap-s-5 rounded-v3-card bg-white p-s-7 text-text shadow-card-v3 inset-shadow-ring-1 focus-ring`}
    >
      <span
        aria-hidden="true"
        className="flex size-12 shrink-0 items-center justify-center rounded-pill bg-yellow-tint text-yellow-text"
      >
        <TrophyIcon />
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="text-v2-body font-bold">{t("noWinT")}</span>
        <span className="text-body-s text-text-3">{t("noWinB")}</span>
      </span>
    </ShellLink>
  );
}

/** How many winners the strip shows (the boards' three, and a couple more to scroll to). */
export const STRIP_WINNERS = 5;

export function WinnersStrip(deps: HomeDeps) {
  const t = useT("home");
  const id = useId();
  const winners = useWinners(deps);
  if (winners.data === undefined) return null;
  const items = winners.data.items;
  if (items.length === 0) {
    return (
      <section aria-labelledby={id} className="mt-s-10">
        <SectionHeader id={id} title={t("winners")} />
        <FirstWinners />
      </section>
    );
  }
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
