"use client";

import { cumulativeSpend } from "@drop/core-ts";
import { useFormatEtb, useT } from "@drop/i18n";
import { CheckIcon, Sheet, SheetRows, noBreak } from "@drop/ui";

/**
 * C1, before the first bid in a drop (design-spec §5, PRD §5 "worst case first"): the entry fee (paid), the drop's
 * bids at most, and the most it can cost — every amount from the API (§8.5: the entry row hidden when it is 0, never
 * 158 or 168). "Got it" names the bid it sends: its fee, or a free bid.
 */
export function FirstBidSheet({
  open,
  entryFeeSantim,
  ladderSantim,
  maxSpendSantim,
  feeSantim,
  free,
  onConfirm,
  onClose,
}: {
  open: boolean;
  entryFeeSantim: number;
  ladderSantim: readonly number[];
  maxSpendSantim: number;
  /** The bid's fee, as on the button. */
  feeSantim: number;
  free: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const t = useT();
  const formatEtb = useFormatEtb();
  const etb = (santim: number) => noBreak(formatEtb(santim));
  const bidsSantim = cumulativeSpend({
    bidsUsed: ladderSantim.length,
    entryFeeSantim: 0,
    ladderSantim,
  });
  const rows = [
    ...(entryFeeSantim > 0
      ? [
          {
            label: t("live.sheetEntry"),
            value: (
              <span className="inline-flex items-center gap-1">
                {etb(entryFeeSantim)}
                <CheckIcon className="size-4 text-leading" />
              </span>
            ),
          },
        ]
      : []),
    { label: t("live.sheetBids", { count: ladderSantim.length }), value: etb(bidsSantim) },
    { label: t("live.sheetMax"), value: etb(maxSpendSantim), tone: "strong" as const },
  ];
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t("live.sheetTitle")}
      primary={{
        label: free ? t("live.sheetOkFree") : t("live.sheetOk", { fee: formatEtb(feeSantim) }),
        onClick: onConfirm,
      }}
      secondary={{ label: t("common.notNow"), onClick: onClose }}
    >
      <SheetRows rows={rows} />
      <p className="mt-3 text-small text-text-2">{t("live.sheetBody")}</p>
    </Sheet>
  );
}
