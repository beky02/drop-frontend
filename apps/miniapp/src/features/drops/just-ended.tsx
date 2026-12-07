"use client";

// Just ended (F92, the owner's Version B board: "proof that people win"): the first 3 rows of `GET /winners` (Home's
// read and key), each the winner's avatar with the trophy badge, the product, "Won by {handle} · 980 players" (the count
// by Home's launch-mode rule) and what they spent, in green (the server's `winnerSpentSantim`, entry included; the words
// "Won for" read out). No phone mask (design-spec §2.12: handles only here). A row opens the result; "All winners ›"
// the Winners tab. Shown on All only; nothing while it loads or when it fails (plan D11).
import type { Schemas } from "@drop/api";
import { useFormatEtb, useT } from "@drop/i18n";
import { Avatar, TrophyIcon } from "@drop/ui/kit";
import { useId } from "react";
import { dropHref } from "../../lib/links";
import { ShellLink } from "../../shell/shell-link";
import { useShowsCount } from "../home/launch-mode";

/** The rows shown. */
export const ENDED_ROWS = 3;

export function JustEnded({ winners }: { winners: readonly Schemas["Winner"][] }) {
  const t = useT("drops");
  const card = useT("dropCard");
  const home = useT("home");
  const etb = useFormatEtb();
  const shows = useShowsCount();
  const headingId = useId();
  const rows = winners.slice(0, ENDED_ROWS);
  if (rows.length === 0) return null;
  return (
    <section aria-labelledby={headingId} className="mt-s-9">
      <div className="flex items-center justify-between gap-s-3">
        <h2 id={headingId} className="text-v2-title font-extrabold text-text">
          {t("ended")}
        </h2>
        {/* 14 px of padding above and below: a 48 px target without moving the line. */}
        <ShellLink
          href="/winners/"
          className="rounded-xs py-3.5 text-caption font-bold text-link focus-ring"
        >
          {t("allWinners")}
          <span aria-hidden="true">&nbsp;›</span>
        </ShellLink>
      </div>
      <ul className="overflow-hidden rounded-lg bg-white inset-shadow-ring-1">
        {rows.map((winner) => (
          <li key={winner.dropId} className="border-b border-line-soft last:border-b-0">
            <ShellLink
              href={
                dropHref("/drop/result", { id: winner.dropId, code: winner.code }) ?? "/winners/"
              }
              className="flex items-center gap-s-5 px-s-6 py-s-5 text-text focus-ring"
            >
              <span className="relative shrink-0">
                <Avatar nickname={winner.winnerHandle} size="lg" />
                <span
                  aria-hidden="true"
                  className="absolute -right-1 -bottom-1 flex size-4.5 items-center justify-center rounded-pill bg-yellow-strong text-yellow-text outline-2 outline-white"
                >
                  <TrophyIcon className="size-3" />
                </span>
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-body-s font-bold">{winner.productName}</span>
                <span className="text-micro text-text-3">
                  {t("wonBy", { handle: winner.winnerHandle })}
                  {shows(winner.registeredCount, null)
                    ? ` · ${card("players", { count: winner.registeredCount })}`
                    : null}
                </span>
              </span>
              <span className="shrink-0 text-caption font-extrabold whitespace-nowrap text-green-text tabular-nums">
                <span className="sr-only">{home("wonFor")} </span>
                {etb(winner.winnerSpentSantim)}
              </span>
            </ShellLink>
          </li>
        ))}
      </ul>
    </section>
  );
}
