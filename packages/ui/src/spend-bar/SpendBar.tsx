"use client";

import { useFormatEtb, useT } from "@drop/i18n";
import { cx } from "../cx";
import { noBreak } from "../no-break";

export type SpendBarProps = {
  /** Bids the user has left in this drop (the ladder's length − `you.bidsUsed`). */
  bidsLeft: number;
  /** What this drop has cost the user so far, entry included (`you.spentSantim`). */
  spentSantim: number;
  /** The most this drop can cost (`maxSpendSantim` from the API, never a constant). */
  maxSpendSantim: number;
  /** Today's spend and the daily limit (`you.todaySpentSantim`, `you.dailyLimitSantim`): the today-vs-limit line. */
  today?: { spentSantim: number; limitSantim: number };
};

/**
 * Bids left and spend so far (design-spec §3, principle 4): "Bids left 6" · "Spent ETB 28 / ETB 168" over a 6 px bar,
 * amber once the drop can cost nothing more (the max reached, or no bids left — whatever the server's spend says);
 * from 80 % of the daily limit, the today line (C11) — amber, red at 100 %. Every amount is santim from the props,
 * kept on one line with its "ETB"; every threshold is an integer comparison.
 */
export function SpendBar({ bidsLeft, spentSantim, maxSpendSantim, today }: SpendBarProps) {
  if (!Number.isSafeInteger(bidsLeft) || bidsLeft < 0) {
    throw new RangeError(`bidsLeft must be a whole number ≥ 0, got ${bidsLeft}`);
  }
  const t = useT("live");
  const formatEtb = useFormatEtb();
  const etb = (santim: number) => noBreak(formatEtb(santim));
  const spent = etb(spentSantim);
  const max = etb(maxSpendSantim);
  const atMax = spentSantim >= maxSpendSantim;
  const done = atMax || bidsLeft === 0;
  // The bar's width is a display ratio, never shown as a number.
  const width = atMax ? 100 : (spentSantim * 100) / maxSpendSantim;

  let line: { level: "near" | "at"; text: string } | null = null;
  if (today) {
    const text = t("today", { spent: etb(today.spentSantim), limit: etb(today.limitSantim) });
    if (today.spentSantim >= today.limitSantim) line = { level: "at", text };
    else if (today.spentSantim * 5 >= today.limitSantim * 4) line = { level: "near", text }; // ≥ 80 %
  }

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-small text-v1-secondary">
        <p data-left>
          {t("leftLabel")} <b className="text-body font-bold text-indigo">{bidsLeft}</b>
        </p>
        <p data-spent>
          {t("spentLabel")}{" "}
          <b className="text-body font-bold text-indigo">{t("spentOf", { spent, max })}</b>
        </p>
      </div>
      <div aria-hidden="true" className="mt-2 h-1.5 overflow-hidden rounded-full bg-line">
        <div
          data-fill
          className={cx("h-full rounded-full", done ? "bg-outbid" : "bg-indigo")}
          style={{ width: `${width}%` }}
        />
      </div>
      {line ? (
        <p
          data-today={line.level}
          className={cx(
            "mt-2 text-small font-bold",
            line.level === "at" ? "text-phase-4" : "text-outbid",
          )}
        >
          {line.text}
        </p>
      ) : null}
    </div>
  );
}
