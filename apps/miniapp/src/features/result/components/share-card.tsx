"use client";

// G4's share card (boards.md §2.6): the winner, their mask only if they opted in (`winnerPhoneMask`, else "Verified ·
// number hidden"), the prize's worth, what the win cost (`winnerSpentSantim`) and how (`winnerBidsUsed` + the entry ·
// `totalBids` from `bidderCount`), and Copy link. The Share button comes with F31's sheet (the owner, 28 Nov 2026).
import { shareQuery, type ApiClient } from "@drop/api";
import { useFormatEtb, useLocale, useT } from "@drop/i18n";
import { noBreak } from "@drop/ui";
import { CopyIcon, MaskedPhone } from "@drop/ui/kit";
import { useQuery } from "@tanstack/react-query";
import { useCallback } from "react";

export interface ShareCardData {
  code: string | null;
  winnerHandle: string;
  winnerPhoneMask: string | null;
  referencePriceSantim: number | null;
  winnerSpentSantim: number | null;
  winnerBidsUsed: number | null;
  entryFeeSantim: number;
  totalBids: number;
  bidderCount: number | null;
}

const isHttps = (url: string) => {
  try {
    return new URL(url).protocol === "https:";
  } catch {
    return false;
  }
};

export type CopyOutcome = "copied" | "failed";

/**
 * Copy link (`GET /drops/{dropId}/share`, a session only): the drop's link to the clipboard, never the share sheet (the
 * Share button is F31's). Only an https link is ever copied (as Detail's share, review SEC1).
 */
export function useCopyDropLink(
  dropId: string,
  { api, enabled }: { api: ApiClient; enabled: boolean },
) {
  const locale = useLocale();
  const query = useQuery({ ...shareQuery(api, dropId, locale), enabled });
  const { data, refetch } = query;
  return useCallback(async (): Promise<CopyOutcome> => {
    const link = data ?? (await refetch()).data;
    if (!link || !isHttps(link.url)) return "failed";
    try {
      await navigator.clipboard.writeText(link.url);
      return "copied";
    } catch {
      return "failed";
    }
  }, [data, refetch]);
}

export function ShareCard({ data, onCopy }: { data: ShareCardData; onCopy: () => void }) {
  const t = useT("result");
  const formatEtb = useFormatEtb();
  const etb = (santim: number) => noBreak(formatEtb(santim));
  return (
    <section
      aria-label={t("cardLabel")}
      className="flex flex-col items-center rounded-sheet bg-white p-s-6 text-center shadow-float"
    >
      {data.code ? (
        <span className="self-end rounded-box bg-paper px-s-3 py-s-1 text-micro font-bold text-text-2 tabular-nums inset-shadow-ring-1">
          {data.code}
        </span>
      ) : null}
      <p data-winner className="mt-s-4 text-h3 text-text">
        {t("won", { handle: data.winnerHandle })}
      </p>
      <MaskedPhone phoneMask={data.winnerPhoneMask} className="text-caption text-text-3" />
      <dl className="mt-s-5 grid w-full grid-cols-2 gap-s-5 rounded-v2-card bg-paper p-s-5 text-left">
        <div className="min-w-0">
          <dt className="text-micro text-text-3">{t("worth")}</dt>
          <dd className="text-h3 font-extrabold text-text tabular-nums">
            {data.referencePriceSantim === null ? "—" : etb(data.referencePriceSantim)}
          </dd>
        </div>
        <div className="min-w-0 border-l border-line pl-s-5">
          <dt className="text-micro text-text-3">{t("wonFor")}</dt>
          <dd data-won-for className="text-h3 font-extrabold text-green-text tabular-nums">
            {data.winnerSpentSantim === null ? "—" : etb(data.winnerSpentSantim)}
          </dd>
        </div>
      </dl>
      {data.winnerBidsUsed !== null && data.bidderCount !== null ? (
        <p data-card-foot className="mt-s-4 text-micro text-text-3">
          {t("cardFoot", {
            bids: data.winnerBidsUsed,
            entry: etb(data.entryFeeSantim),
            totalBids: data.totalBids,
            people: data.bidderCount,
          })}
        </p>
      ) : null}
      <button
        type="button"
        onClick={onCopy}
        className="mt-s-5 flex min-h-12 w-full items-center justify-center gap-s-3 rounded-v2-btn bg-paper text-body-l font-bold text-text inset-shadow-ring-1 focus-ring"
      >
        <CopyIcon className="size-4" />
        {t("copy")}
      </button>
    </section>
  );
}
