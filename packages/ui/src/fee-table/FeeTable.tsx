"use client";

import { cumulativeSpend } from "@drop/core-ts";
import { useFormatEtb, useT } from "@drop/i18n";
import { cx } from "../cx";

type FeeTableProps = {
  /** The drop's entry fee in santim (`entryFeeSantim`); 0 leaves the entry row out (design-spec §8.5). */
  entryFeeSantim: number;
  /** The fee of each bid in santim, first to last (`ladderSantim`). */
  ladderSantim: readonly number[];
  /** The most the drop can cost (`maxSpendSantim`, the API's): the caption's max. */
  maxSpendSantim: number;
};

/**
 * A3's fee table (design-spec §4): "What it can cost (max ETB 168)", then the entry fee and each bid with the total so
 * far (core-ts `cumulativeSpend`, the backend's maths), the last total in red — the worst case, shown before anyone
 * pays (principle 2). A real `<table>`: each row is named by its first cell, each amount by its column.
 */
export function FeeTable({ entryFeeSantim, ladderSantim, maxSpendSantim }: FeeTableProps) {
  const t = useT("detail");
  const etb = useFormatEtb();
  const rows = [
    ...(entryFeeSantim > 0
      ? [{ key: "entry", label: t("entryRow"), fee: entryFeeSantim, total: entryFeeSantim }]
      : []),
    ...ladderSantim.map((fee, index) => ({
      key: `bid-${index + 1}`,
      label: t("feeBid", { n: index + 1 }),
      fee,
      total: cumulativeSpend({ bidsUsed: index + 1, entryFeeSantim, ladderSantim }),
    })),
  ];
  return (
    <table className="w-full border-collapse rounded-card bg-white text-body">
      <caption className="px-4 pt-4 pb-2 text-left text-title text-indigo">
        {t("feeTitle", { max: etb(maxSpendSantim) })}
      </caption>
      <thead>
        <tr className="text-small text-text-2">
          <td className="px-4 pb-1" />
          <th scope="col" className="pb-1 text-right font-normal">
            {t("feeCol")}
          </th>
          <th scope="col" className="px-4 pb-1 text-right font-normal">
            {t("totalCol")}
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row, index) => {
          const last = index === rows.length - 1;
          return (
            <tr key={row.key} className="border-t border-line">
              <th scope="row" className="px-4 py-2 text-left font-normal text-text-3">
                {row.label}
              </th>
              <td className="py-2 text-right whitespace-nowrap text-text-3 tabular-nums">
                {etb(row.fee)}
              </td>
              <td
                data-last-total={last || undefined}
                className={cx(
                  "px-4 py-2 text-right font-bold whitespace-nowrap tabular-nums",
                  last ? "text-phase-4" : "text-indigo",
                )}
              >
                {etb(row.total)}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
