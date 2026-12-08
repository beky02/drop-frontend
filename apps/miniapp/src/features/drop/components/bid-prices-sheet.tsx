"use client";

// C1b Bid prices (`?sheet=prices`; the board A3bPrices; F27b): one row per bid of the drop's own ladder — its number,
// its price and what the player has spent by then, the entry included — ending at `maxSpendSantim`. Every number is the
// API's: when the ladder and the entry don't add up to `maxSpendSantim`, the sheet shows the load error, never a total
// of its own (F27 AC 3).
import type { Schemas } from "@drop/api";
import { useFormatEtb, useT } from "@drop/i18n";
import { Button, Sheet } from "@drop/ui/kit";

type Terms = Pick<Schemas["DropDetail"], "entryFeeSantim" | "ladderSantim" | "maxSpendSantim">;

/** Each bid's number, price and running total from the entry; null when they don't end at `maxSpendSantim`. */
export function priceRows(
  drop: Terms,
): { n: number; priceSantim: number; spentSantim: number }[] | null {
  let spent = drop.entryFeeSantim;
  const rows = drop.ladderSantim.map((price, i) => {
    spent += price;
    return { n: i + 1, priceSantim: price, spentSantim: spent };
  });
  return rows.length > 0 && spent === drop.maxSpendSantim ? rows : null;
}

export function BidPricesSheet({
  open,
  drop,
  onClose,
  modal = false,
}: {
  open: boolean;
  drop: Terms;
  onClose: () => void;
  /** The desktop page's pop-up from 1024 px (F95: the kit Sheet's `modal`). */
  modal?: boolean;
}) {
  const t = useT("bidPricesSheet");
  const common = useT("common");
  const etb = useFormatEtb();
  const rows = priceRows(drop);
  return (
    <Sheet
      open={open}
      onClose={onClose}
      modal={modal}
      title={t("sheetTitle")}
      footer={
        <Button variant="strong" onClick={onClose}>
          {t("gotIt")}
        </Button>
      }
    >
      {rows === null ? (
        <div role="alert" className="flex flex-col gap-s-2 py-s-4">
          <p className="text-v2-title text-text">{common("errorTitle")}</p>
          <p className="text-v2-body text-text-3">{common("errorBody")}</p>
        </div>
      ) : (
        <>
          <p className="text-v2-body text-text-3">
            {t("sheetSub", {
              firstBid: etb(rows[0]!.priceSantim),
              maxBids: rows.length,
              maxSpend: etb(drop.maxSpendSantim),
            })}
          </p>
          <table className="mt-s-5 w-full overflow-hidden rounded-v2-btn text-left text-v2-body tabular-nums shadow-[inset_0_0_0_1px_var(--color-line)]">
            <thead className="bg-paper text-caption font-bold text-text-3">
              <tr>
                <th scope="col" className="px-s-5 py-s-3">
                  {t("colBid")}
                </th>
                <th scope="col" className="px-s-5 py-s-3">
                  {t("colPrice")}
                </th>
                <th scope="col" className="px-s-5 py-s-3 text-right">
                  {t("colTotal")}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => {
                const last = i === rows.length - 1;
                return (
                  <tr
                    key={row.n}
                    data-last={last || undefined}
                    className={
                      last ? "border-t border-line-soft bg-paper" : "border-t border-line-soft"
                    }
                  >
                    <td className="px-s-5 py-s-2">#{row.n}</td>
                    <td className="px-s-5 py-s-2 font-bold">{etb(row.priceSantim)}</td>
                    <td className={`px-s-5 py-s-2 text-right ${last ? "font-extrabold" : ""}`}>
                      {etb(row.spentSantim)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="mt-s-4 text-caption text-text-3">{t("sheetNote")}</p>
        </>
      )}
    </Sheet>
  );
}
