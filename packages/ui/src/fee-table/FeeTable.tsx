"use client";

import { cumulativeSpend } from "@drop/core-ts";
import { useFormatEtb, useT } from "@drop/i18n";
import { useId } from "react";
import { cx } from "../cx";

type FeeTableProps = {
  /** The drop's entry fee in santim (`entryFeeSantim`); 0 leaves the entry row out (design-spec §8.5). */
  entryFeeSantim: number;
  /** The fee of each bid in santim, first to last (`ladderSantim`). */
  ladderSantim: readonly number[];
  /** The most the drop can cost (`maxSpendSantim`, the API's): the title's max. */
  maxSpendSantim: number;
  /**
   * The title as a heading of this level that names the table, for a page whose sections are headings (A3), so heading
   * navigation finds the worst case (review A4). Without it, the title is the table's caption.
   */
  headingLevel?: 2 | 3;
};

/**
 * A3's fee table (design-spec §4): "What it can cost (max ETB 168)", then the entry fee and each bid with the total so
 * far (core-ts `cumulativeSpend`, the backend's maths), the last total in red — the worst case, shown before anyone
 * pays (principle 2). A real `<table>`: each row is named by its first cell, each amount by its column.
 */
export function FeeTable({
  entryFeeSantim,
  ladderSantim,
  maxSpendSantim,
  headingLevel,
}: FeeTableProps) {
  const t = useT("detail");
  const etb = useFormatEtb();
  const titleId = useId();
  const title = t("feeTitle", { max: etb(maxSpendSantim) });
  const Heading = headingLevel === 3 ? "h3" : "h2";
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
    // The card is the wrapper: a collapsed table ignores border-radius.
    <div className="overflow-hidden rounded-card bg-white">
      {headingLevel ? (
        <Heading id={titleId} className="px-4 pt-4 pb-2 text-title text-indigo">
          {title}
        </Heading>
      ) : null}
      <table
        aria-labelledby={headingLevel ? titleId : undefined}
        className="w-full border-collapse text-body"
      >
        {headingLevel ? null : (
          <caption className="px-4 pt-4 pb-2 text-left text-title text-indigo">{title}</caption>
        )}
        <thead>
          <tr className="text-small text-v1-secondary">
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
                <th scope="row" className="px-4 py-2 text-left font-normal text-v1-body">
                  {row.label}
                </th>
                <td className="py-2 text-right whitespace-nowrap text-v1-body tabular-nums">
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
    </div>
  );
}
