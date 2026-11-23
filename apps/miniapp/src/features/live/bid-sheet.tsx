"use client";

import { cumulativeSpend } from "@drop/core-ts";
import { useFormatEtb, useT } from "@drop/i18n";
import { CheckIcon, Sheet, SheetRows, noBreak } from "@drop/ui";

/**
 * The bid's sheet: one dialog whose steps are read out as they change (F06d plan, Design).
 * - `ask`, "Use free bids first?" (PRD §6, default yes): Yes / No, and the bar's free-bid hint with the fee the
 *   balance pays when no token is usable (worst case first, review M1). It sends nothing itself: the room decides what
 *   an answer does (F06d D1).
 * - `c1`, before the first bid in a drop (design-spec §5, PRD §5 "worst case first"): the entry fee (paid), the drop's
 *   bids at most, and the most it can cost — every amount from the API (§8.5: the entry row hidden when it is 0, never
 *   158 or 168). "Got it" names the bid it sends: its fee, or a free bid.
 */
export function BidSheet({
  open,
  step,
  freeTokens,
  onYes,
  onNo,
  entryFeeSantim,
  ladderSantim,
  maxSpendSantim,
  feeSantim,
  free,
  onConfirm,
  onClose,
}: {
  open: boolean;
  step: "ask" | "c1";
  /** The user's free bids, as the room counts them (`user.freeTokens`). */
  freeTokens: number;
  onYes: () => void;
  onNo: () => void;
  entryFeeSantim: number;
  ladderSantim: readonly number[];
  maxSpendSantim: number;
  /** The bid's fee, as on the button; the ask names it as the fallback when no token is usable. */
  feeSantim: number;
  free: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const t = useT();
  const formatEtb = useFormatEtb();
  const etb = (santim: number) => noBreak(formatEtb(santim));
  if (step === "ask") {
    return (
      <Sheet
        open={open}
        onClose={onClose}
        step={step}
        title={t("live.freeAskTitle")}
        primary={{ label: t("live.freeAskYes"), onClick: onYes }}
        secondary={{ label: t("live.freeAskNo"), onClick: onNo }}
      >
        <p className="text-body text-text-2">{t("live.freeAskBody", { count: freeTokens })}</p>
        {/* The worst case before Yes sends (review M1): with no usable token the balance pays this fee (contract). */}
        <p className="mt-2 text-small text-text-2">
          {t("live.hintFree", { count: freeTokens, fee: etb(feeSantim) })}
        </p>
      </Sheet>
    );
  }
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
      step={step}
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
