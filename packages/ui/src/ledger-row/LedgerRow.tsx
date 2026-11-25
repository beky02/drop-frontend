"use client";

import { useFormatEtb, useT } from "@drop/i18n";
import type { ReactNode } from "react";
import { cx } from "../cx";

type LedgerRowProps = {
  /** The API's localised label (`LedgerEntry.label`: "Bid #4 · Galaxy A17"). */
  label: ReactNode;
  /** Signed, in santim (`LedgerEntry.amountSantim`): below 0 a debit, above 0 a credit. */
  amountSantim: number;
  /** A line under the label — the caller's formatted time ("8:41 PM"). */
  meta?: ReactNode;
};

/**
 * One wallet history row (F1): the label, an optional time, and the signed amount — `−ETB 8` for a debit,
 * `+ETB 100` (green) for a credit. Renders an `<li>`: put the rows in a `<ul>`.
 */
export function LedgerRow({ label, amountSantim, meta }: LedgerRowProps) {
  const t = useT("wallet");
  const etb = useFormatEtb();
  const credit = amountSantim > 0;
  return (
    <li className="flex items-center justify-between gap-3 border-b border-line py-3 last:border-0">
      <div className="min-w-0">
        <p className="text-body text-indigo">{label}</p>
        {meta ? <p className="text-micro text-v1-secondary">{meta}</p> : null}
      </div>
      {/* formatEtb prints a debit's minus; a credit's plus is in the message (core-ts README). */}
      <p
        className={cx(
          "shrink-0 text-body font-bold whitespace-nowrap tabular-nums",
          credit ? "text-leading" : "text-indigo",
        )}
      >
        {credit ? t("credit", { amount: etb(amountSantim) }) : etb(amountSantim)}
      </p>
    </li>
  );
}
