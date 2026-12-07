"use client";

// What the drop can cost (F90; the board's lines 78–89): its entry, its fee range and the most it can cost, all the
// API's, and what the wallet's balance covers. Below the first screen at 360 × 800 (under the when card, behind the
// floating bar), so it comes with the lower blocks' chunk (detail-more.tsx), not the route's first load. The join
// sheet shows the worst case again before any payment (rule 7).
import type { Schemas } from "@drop/api";
import { useFormatEtb, useT } from "@drop/i18n";
import { lineIcon } from "@drop/ui/kit";
import { isFreeEntry } from "../join/entry-label";
import { bidsCovered } from "./covers";
import { CARD, digitsOf, useSmall } from "./detail-facts";

const TickIcon = /*#__PURE__*/ lineIcon("TickIcon", <path d="M5 12l5 5 9-10" />);

function Tile({ label, value, max = false }: { label: string; value: string; max?: boolean }) {
  const small = useSmall();
  return (
    // A column with the amount at the foot: an Amharic label on two lines keeps the three amounts level (review D4).
    <div
      className={`flex flex-col justify-between rounded-box px-s-3 py-s-4 ${max ? "bg-green-tint" : "bg-paper"}`}
    >
      <p className={`font-semibold ${max ? "text-green-text" : "text-text-3"} ${small}`}>{label}</p>
      <b
        className={`mt-0.5 block font-extrabold whitespace-nowrap tabular-nums ${max ? "text-green-text" : ""}`}
        style={{ fontSize: 16 }}
      >
        {value}
      </b>
    </div>
  );
}

export function CostCard({
  drop,
  balanceSantim,
  onPrices,
}: {
  drop: Schemas["DropDetail"];
  /** The wallet's balance when the bar offers Join (plan D1), else null: no balance line. */
  balanceSantim: number | null;
  /** Opens C1b; null until the sheets' chunk is in (no button that does nothing). */
  onPrices: (() => void) | null;
}) {
  const t = useT("dropMore");
  const dd = useT("dropDetail");
  // The bids the balance covers after the entry; a line only when it pays the entry and at least one bid (plan D1).
  const covered = balanceSantim === null ? null : bidsCovered(drop, balanceSantim);
  const balance =
    balanceSantim !== null && covered !== null && covered >= 1
      ? { santim: balanceSantim, bids: covered }
      : null;
  const etb = useFormatEtb();
  const small = useSmall();
  const ladder = drop.ladderSantim;
  const min = Math.min(...ladder);
  const max = Math.max(...ladder);
  return (
    <section className={`mt-s-5 p-s-6 ${CARD}`} aria-labelledby="cost-title" data-testid="cost">
      <h2 id="cost-title" className={`font-semibold text-text-3 ${small}`}>
        {t("costTitle")}
      </h2>
      <div className="mt-s-3 grid grid-cols-3 gap-s-3">
        <Tile
          label={t("entry")}
          value={isFreeEntry(drop.entryFeeSantim) ? dd("free") : etb(drop.entryFeeSantim)}
        />
        <Tile
          label={t("eachBid")}
          value={min === max ? etb(min) : `${etb(min)}–${digitsOf(etb(max))}`}
        />
        <Tile label={t("maxSpend")} value={etb(drop.maxSpendSantim)} max />
      </div>
      {balance ? (
        <p
          data-testid="covers"
          className="mt-s-4 flex items-center gap-s-3 rounded-box bg-green-tint px-s-5 py-s-4 text-caption font-bold text-green-text"
        >
          <TickIcon className="size-3.5" />
          {t("covers", { balance: etb(balance.santim), bids: balance.bids })}
        </p>
      ) : null}
      {onPrices ? (
        <button
          type="button"
          onClick={onPrices}
          className="mt-s-2 min-h-12 text-caption font-bold text-link focus-ring"
        >
          {t("seePrices")} ›
        </button>
      ) : null}
    </section>
  );
}
