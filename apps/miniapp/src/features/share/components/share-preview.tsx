"use client";

// G6's preview card (boards.md §3.4): the prize's photo on the stage with the DROP badge, the product, its worth (the
// existing `common.prizeWorth` with `referencePriceSantim`; no line when it is null), when it starts and its entry
// (`share.when`, approved), then who shared it (signed in only, in-app only: O25) and "Opens in telebirr · DROP". Not a
// link. Every amount is the API's, formatted here.
import type { Schemas } from "@drop/api";
import { serverNowMs } from "@drop/core-ts";
import { useDateLine, useFormatEtb, useT } from "@drop/i18n";
import { noBreak, useNow } from "@drop/ui";
import { Photo, safePhoto } from "@drop/ui/kit";

/** The board's drop mark (boards.md §3.4), decorative. */
function DropMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-2.5 fill-mint">
      <path d="M12 2.5s7 7.4 7 12.5a7 7 0 0 1-14 0c0-5.1 7-12.5 7-12.5z" />
    </svg>
  );
}

export function SharePreview({
  drop,
  sharer,
  serverOffsetMs,
}: {
  drop: Schemas["DropDetail"];
  /** `Me.handle` when signed in; null signed out (no line). */
  sharer: string | null;
  /** The pong's offset, null before it (the phone's clock until then). */
  serverOffsetMs: number | null;
}) {
  // Its own minute ticker (review Q3): only the open sheet re-renders for the date line.
  const clientNow = useNow(60_000);
  const nowMs =
    clientNow === null
      ? Date.parse(drop.startAt)
      : serverNowMs({ clientNowMs: clientNow, serverOffsetMs: serverOffsetMs ?? 0 });
  const t = useT("share");
  const common = useT("common");
  const formatEtb = useFormatEtb();
  const dateLine = useDateLine();
  const etb = (santim: number) => noBreak(formatEtb(santim));
  const photo = safePhoto(drop.product.imageMedium ?? drop.product.image);
  return (
    <div data-share-preview className="overflow-hidden rounded-v2-btn inset-shadow-ring-1">
      <div className="relative flex h-28 items-center justify-center bg-stage">
        {photo ? <Photo src={photo} alt="" className="size-24 object-contain" /> : null}
        <span
          aria-hidden="true"
          className="absolute top-2.5 left-2.5 inline-flex h-6 items-center gap-1.25 rounded-pill bg-white pr-s-3 pl-s-1 text-micro font-bold tracking-[1px] text-text"
        >
          <span className="flex size-4.5 items-center justify-center rounded-sm bg-text">
            <DropMark />
          </span>
          DROP
        </span>
      </div>
      <div className="px-s-5 pt-2.5 pb-s-5">
        <b className="block text-v2-body text-text">{drop.product.name}</b>
        {drop.product.referencePriceSantim !== null ? (
          <p data-worth className="text-caption text-text-2">
            {common("prizeWorth")} {etb(drop.product.referencePriceSantim)}
          </p>
        ) : null}
        <p data-when className="text-caption text-text-3">
          {t("when", {
            when: dateLine(drop.startAt, nowMs),
            entry: etb(drop.entryFeeSantim), // a paid entry: `shareable` keeps a free one out
          })}
        </p>
        <div className="mt-s-3 flex items-start justify-between gap-s-3 border-t border-line-soft pt-s-3 text-micro">
          {sharer ? (
            <span data-sharer className="text-text-3">
              {t("from", { handle: sharer })}
            </span>
          ) : null}
          <b className="ml-auto text-right text-link">{t("opens")}</b>
        </div>
      </div>
    </div>
  );
}
