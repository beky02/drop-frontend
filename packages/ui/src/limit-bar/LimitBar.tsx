"use client";

import { useFormatEtb, useT } from "@drop/i18n";
import type { ReactNode } from "react";
import { cx } from "../cx";

type LimitBarProps = {
  /** "Daily limit" / "Monthly limit": the card's `h2`. */
  title: ReactNode;
  /** The `h2`'s id, for the action to name what it acts on (`describedBy`). */
  titleId?: string;
  /** Which spend this is: today's (`todaySpentSantim`) or this month's (`monthSpentSantim`). */
  period: "day" | "month";
  spentSantim: number;
  /** The limit in force now (`dailyLimitSantim` / `monthlyLimitSantim`), never a pending one. */
  limitSantim: number;
  /** A pending raise, formatted by the caller from the API ("Rises to ETB 300 on Nov 25, 8:00 PM"). */
  pending?: ReactNode;
  /** The card's button ("Change"). */
  action?: ReactNode;
};

/**
 * One spend limit (F5): the limit, "ETB 80 of ETB 300 today" and a 6 px bar — amber from 80 % of the limit, red at it,
 * as `SpendBar`'s today line (C11) — and a pending raise under it. Every amount is santim from the props.
 */
export function LimitBar({
  title,
  titleId,
  period,
  spentSantim,
  limitSantim,
  pending,
  action,
}: LimitBarProps) {
  const t = useT("limits");
  const etb = useFormatEtb();
  const level =
    spentSantim >= limitSantim ? "at" : spentSantim * 5 >= limitSantim * 4 ? "near" : "ok"; // ≥ 80 %
  // A display ratio for the bar's width, never shown as a number.
  const width = level === "at" ? 100 : (spentSantim * 100) / limitSantim;
  const used = { spent: etb(spentSantim), limit: etb(limitSantim) };
  return (
    <section className="rounded-card bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id={titleId} className="text-small font-bold text-v1-secondary">
            {title}
          </h2>
          <p className="text-display whitespace-nowrap text-indigo tabular-nums">
            {etb(limitSantim)}
          </p>
        </div>
        {/* Its own width, not the row's: the limit beside it stays on one line at 360 px. */}
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      <p
        className={cx(
          "mt-2 text-small",
          level === "at" ? "text-phase-4" : level === "near" ? "text-outbid" : "text-v1-secondary",
        )}
      >
        {period === "day" ? t("dailyUsed", used) : t("monthlyUsed", used)}
      </p>
      <div aria-hidden="true" className="mt-2 h-1.5 overflow-hidden rounded-full bg-line">
        <div
          data-limit-fill
          className={cx(
            "h-full rounded-full",
            level === "at" ? "bg-phase-4" : level === "near" ? "bg-outbid" : "bg-indigo",
          )}
          style={{ width: `${width}%` }}
        />
      </div>
      {pending ? <p className="mt-3 text-small text-indigo">{pending}</p> : null}
    </section>
  );
}
