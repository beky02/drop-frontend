"use client";

import type { Schemas } from "@drop/api";
import { useT } from "@drop/i18n";
import { WinnerRow } from "@drop/ui";
import { useId } from "react";

/** At most this many: a strip, not the winners page (F10 Fairness). */
const MAX_WINNERS = 5;

/**
 * PRD S1's "Recent winners", from the Results tab's own answer (F04 plan Q2: the contract has no winners endpoint
 * and no delivery photos): the ended drops that were awarded or delivered, newest first — handle, product, product
 * photo. Nothing shows while that answer is missing or has no winner (secondary content: it fails silently).
 */
export function RecentWinners({ drops }: { drops: Schemas["DropSummary"][] | undefined }) {
  const t = useT("home");
  const titleId = useId();
  const winners = (drops ?? [])
    .filter(
      (drop): drop is typeof drop & { winnerHandle: string } =>
        (drop.status === "AWARDED" || drop.status === "FULFILLED") && Boolean(drop.winnerHandle),
    )
    .slice(0, MAX_WINNERS);
  if (winners.length === 0) return null;
  return (
    <section aria-labelledby={titleId} className="mt-6 rounded-card bg-white px-4 py-2">
      <h2 id={titleId} className="pt-2 text-title text-indigo">
        {t("winnersTitle")}
      </h2>
      {/* role="list": Safari drops a list's role when list-style is none (a11y A4). */}
      <ul role="list">
        {winners.map((drop) => (
          <WinnerRow
            key={drop.id}
            handle={drop.winnerHandle}
            productName={drop.product.name}
            imageUrl={drop.product.image}
          />
        ))}
      </ul>
    </section>
  );
}
