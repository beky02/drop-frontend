"use client";

import { useFormatEtb, useT } from "@drop/i18n";
import { cx } from "../cx";

type SpendBarProps = {
  /** Bids the user has left in this drop (the ladder's length − `you.bidsUsed`). */
  bidsLeft: number;
  /** What this drop has cost the user so far, entry included (`you.spentSantim`). */
  spentSantim: number;
  /** The most this drop can cost (`maxSpendSantim` from the API, never a constant). */
  maxSpendSantim: number;
  /** Today's spend and the daily limit (`you`): give both for the today-vs-limit line. */
  todaySpentSantim?: number;
  dailyLimitSantim?: number;
};

/**
 * Bids left and spend so far (design-spec §3, principle 4): "Bids left 6" · "Spent ETB 28 / ETB 168" over a 6 px bar,
 * amber once the max is reached; from 80 % of the daily limit, the today line (C11) — amber, red at 100 %. Every
 * amount is santim from the props; every threshold is an integer comparison.
 */
export function SpendBar({
  bidsLeft,
  spentSantim,
  maxSpendSantim,
  todaySpentSantim,
  dailyLimitSantim,
}: SpendBarProps) {
  if (!Number.isSafeInteger(bidsLeft) || bidsLeft < 0) {
    throw new RangeError(`bidsLeft must be a whole number ≥ 0, got ${bidsLeft}`);
  }
  const t = useT("live");
  const etb = useFormatEtb();
  const spent = etb(spentSantim);
  const max = etb(maxSpendSantim);
  const maxed = spentSantim >= maxSpendSantim;
  // The bar's width is a display ratio, never shown as a number.
  const width = maxed ? 100 : (spentSantim * 100) / maxSpendSantim;

  let today: { level: "near" | "at"; text: string } | null = null;
  if (todaySpentSantim !== undefined && dailyLimitSantim !== undefined) {
    const text = t("today", { spent: etb(todaySpentSantim), limit: etb(dailyLimitSantim) });
    if (todaySpentSantim >= dailyLimitSantim) today = { level: "at", text };
    else if (todaySpentSantim * 5 >= dailyLimitSantim * 4) today = { level: "near", text }; // ≥ 80 %
  }

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-small text-text-2">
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
          className={cx("h-full rounded-full", maxed ? "bg-outbid" : "bg-indigo")}
          style={{ width: `${width}%` }}
        />
      </div>
      {today ? (
        <p
          data-today={today.level}
          className={cx(
            "mt-2 text-small font-bold",
            today.level === "at" ? "text-phase-4" : "text-outbid",
          )}
        >
          {today.text}
        </p>
      ) : null}
    </div>
  );
}
