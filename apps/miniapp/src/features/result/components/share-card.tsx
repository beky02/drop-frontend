"use client";

// G4's share card (boards.md §2.6): the DROP mark and the code, the crown and the winner's initial, the winner, their
// mask only if they opted in (`winnerPhoneMask`, else "Verified · number hidden"), the prize's worth, what the win cost
// (`winnerSpentSantim`) and how (`winnerBidsUsed` + the entry · `totalBids` from `bidderCount`), and Copy link. The
// Share button comes with F31's sheet (the owner, 28 Nov 2026).
import { useFormatEtb, useT } from "@drop/i18n";
import { noBreak } from "@drop/ui";
import { CopyIcon, MaskedPhone, avatarInitial } from "@drop/ui/kit";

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

/** A host name (and port), nothing else: `/config`'s `links.shareHost` never builds anything but an https page. */
const HOST = /^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?(?::\d{1,5})?$/i;

/**
 * The drop's share page, `https://<links.shareHost>/d/<code>` (contract 0.13.14: the app builds it, so signed-out
 * viewers can share too; `GET /drops/{id}/share` is deprecated and needs a session). Null without a code or with a host
 * that isn't one (review SEC1's rule: only an https link ever reaches the clipboard).
 */
export function dropShareUrl(shareHost: string, code: string | null): string | null {
  if (!code || !HOST.test(shareHost)) return null;
  return `https://${shareHost}/d/${encodeURIComponent(code)}`;
}

export type CopyOutcome = "copied" | "failed";

/** Copy link: the share page to the clipboard, never the share sheet (the Share button is F31's). */
export async function copyDropLink(url: string): Promise<CopyOutcome> {
  try {
    await navigator.clipboard.writeText(url);
    return "copied";
  } catch {
    return "failed";
  }
}

/** The board's paths (boards.md §2.6), decorative. */
function DropMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-3.25 fill-mint">
      <path d="M12 2.5s7 7.4 7 12.5a7 7 0 0 1-14 0c0-5.1 7-12.5 7-12.5z" />
    </svg>
  );
}
function TagIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="size-3 fill-none stroke-current stroke-2"
      strokeLinejoin="round"
    >
      <path d="M3 12V4h8l10 10-8 8z" />
      <circle cx="7.5" cy="8.5" r="1.5" />
    </svg>
  );
}
function CrownIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="size-5.5 fill-none stroke-current stroke-2"
      strokeLinejoin="round"
    >
      <path d="M3 8l4 4 5-7 5 7 4-4-2 11H5z" />
    </svg>
  );
}

export function ShareCard({ data, onCopy }: { data: ShareCardData; onCopy: (() => void) | null }) {
  const t = useT("result");
  const formatEtb = useFormatEtb();
  const etb = (santim: number) => noBreak(formatEtb(santim));
  return (
    <section
      aria-label={t("cardLabel")}
      className="flex flex-col items-center rounded-sheet bg-white p-s-6 text-center shadow-float"
    >
      <div className="flex w-full items-center justify-between gap-s-4">
        <span
          aria-hidden="true"
          className="inline-flex items-center gap-s-2 text-caption font-bold tracking-[1px] text-text"
        >
          <span className="flex size-6 items-center justify-center rounded-md bg-text">
            <DropMark />
          </span>
          DROP
        </span>
        {data.code ? (
          <span className="inline-flex h-6.5 items-center gap-s-1 rounded-md bg-paper px-s-3 text-micro font-bold text-text-2 tabular-nums inset-shadow-ring-1">
            <TagIcon />
            {data.code}
          </span>
        ) : null}
      </div>
      <span className="mt-s-5 text-yellow-text">
        <CrownIcon />
      </span>
      <span
        aria-hidden="true"
        className="mt-0.5 flex size-15 items-center justify-center rounded-pill bg-yellow-strong text-h3 font-bold text-text"
      >
        {avatarInitial(data.winnerHandle)}
      </span>
      <p data-winner className="mt-s-4 text-h2 text-text">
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
      {onCopy ? (
        <button
          type="button"
          onClick={onCopy}
          className="mt-s-5 flex min-h-12 w-full items-center justify-center gap-s-3 rounded-v2-btn bg-paper text-body-l font-bold text-text inset-shadow-ring-1 focus-ring"
        >
          <CopyIcon className="size-4" />
          {t("copy")}
        </button>
      ) : null}
    </section>
  );
}
