"use client";

// The MIX page's photo stage (F90; the board's lines 23–37): the product's photos on the mint glow, Back and Share
// floating on top (no bell: no per-drop reminder in the contract), the countdown chip at the bottom left for an upcoming
// drop (today's status pill there for a running or ended one; none while paused, as before), the photo count, and the
// thumbnails under it when there is more than one photo. Only `https://` photos are shown (contract: an https host).
// The chip counts on the server's clock: the shared ticker plus the socket's offset, through core-ts (rule 4).
import type { Schemas } from "@drop/api";
import { remainingMs } from "@drop/core-ts";
import { useT } from "@drop/i18n";
import { useNow } from "@drop/ui";
import { Photo, StatusPill, type StatusKind } from "@drop/ui/kit";
import { useState, type CSSProperties } from "react";
import { BackLink } from "../../lib/back";
import { https, prizeContent } from "./content";
import { chipWords, type CountdownWords } from "./countdown-words";
import { ArrowLeftIcon, ShareNodesIcon, StopwatchIcon } from "./detail-icons";

const RUNNING = new Set<Schemas["DropStatus"]>(["LIVE", "PAUSED"]);
const SOON = new Set<Schemas["DropStatus"]>(["SCHEDULED", "DRAFT"]);

export const statusKind = (status: Schemas["DropStatus"]): StatusKind =>
  RUNNING.has(status) ? "live" : SOON.has(status) ? "upcoming" : "ended";

/**
 * The drop's photos, big and as thumbnails: `images[]` (only https), the first big one at 720 px (`imageMedium`). Each
 * thumbnail is its photo at 160 px from `imagesSmall[i]` when that lists one per photo (B36 scope 11, 0.13.45), else the
 * first from `imageSmall` and the rest the photos themselves; a small URL that isn't https gives way to its photo. A
 * product with no https photo has none: the glow alone. `medium: false` (the desktop's 440 px stage, F95 plan D7): the
 * first big one is the full `image` too.
 */
export function photosOf(
  product: Schemas["Product"],
  { medium = true }: { medium?: boolean } = {},
): { big: string[]; thumbs: string[] } {
  const listed = product.images.length > 0 ? product.images : [product.image];
  const small = prizeContent(product).imagesSmall;
  const paired = product.images.length > 0 && small.length === listed.length;
  const photos = listed.flatMap((url, i) =>
    https(url) === null
      ? []
      : [
          {
            big: i === 0 && medium ? (https(product.imageMedium) ?? url) : url,
            thumb:
              (paired ? https(small[i]) : null) ??
              (i === 0 ? https(product.imageSmall) : null) ??
              url,
          },
        ],
  );
  return { big: photos.map(({ big }) => big), thumbs: photos.map(({ thumb }) => thumb) };
}

/** The chip's and the bar's words in the page's language (the board's "6d 5h", "5h 14m", "6d 5h 14m"). */
export function useCountdownText(): {
  chip: (words: CountdownWords) => string;
  bar: (words: CountdownWords) => string;
} {
  const t = useT("dropDetail");
  const hoursOrClock = (words: CountdownWords) =>
    words.kind === "hours"
      ? t("chipHours", { h: words.h, m: words.m })
      : words.kind === "clock"
        ? words.clock
        : "";
  return {
    chip: (words) =>
      words.kind === "days" ? t("chipDays", { d: words.d, h: words.h }) : hoursOrClock(words),
    bar: (words) =>
      words.kind === "days"
        ? t("barDays", { d: words.d, h: words.h, m: words.m })
        : hoursOrClock(words),
  };
}

const STAGE: CSSProperties = {
  height: 300,
  backgroundImage: "linear-gradient(180deg, var(--c-stage) 0%, var(--c-paper) 100%)",
};
const GLOW: CSSProperties = {
  left: "50%",
  top: 10,
  width: 320,
  height: 320,
  marginLeft: -160,
  backgroundImage: "radial-gradient(circle, rgba(34,221,176,0.26) 0%, rgba(34,221,176,0) 68%)",
};
const FLOOR: CSSProperties = {
  left: "50%",
  top: 236,
  width: 220,
  height: 14,
  marginLeft: -110,
  background: "rgba(27,26,58,0.10)",
};
const FLOAT: CSSProperties = {
  background: "rgba(255,255,255,0.94)",
  boxShadow: "0 2px 10px rgba(27,26,58,0.12)",
};
const CHIP: CSSProperties = {
  left: 12,
  bottom: 12,
  height: 40,
  padding: "0 14px 0 11px",
  fontSize: 18,
  boxShadow: "0 8px 20px rgba(27,26,58,0.25)",
};
const COUNT: CSSProperties = { right: 14, bottom: 14, background: "rgba(27,26,58,0.72)" };

export function DetailStage({
  drop,
  serverOffsetMs,
  onShare,
}: {
  drop: Schemas["DropDetail"];
  /** The pong's offset, null before it (then the phone's clock, as every countdown on this page). */
  serverOffsetMs: number | null;
  /** Today's Share (the sheet over the page), or null when the drop isn't shared. */
  onShare: (() => void) | null;
}) {
  const t = useT("dropDetail");
  const text = useCountdownText();
  const clientNowMs = useNow();
  const { big, thumbs } = photosOf(drop.product);
  const [shown, setShown] = useState(0);
  const kind = statusKind(drop.status);
  const left =
    kind !== "upcoming" || clientNowMs === null
      ? null
      : remainingMs({
          deadlineMs: Date.parse(drop.startAt),
          clientNowMs,
          serverOffsetMs: serverOffsetMs ?? 0,
        });
  const index = shown < big.length ? shown : 0; // a re-read with fewer photos falls back to the first (review Q3)
  const photo = big[index] ?? null;

  return (
    <>
      <div className="relative overflow-hidden" style={STAGE} data-testid="stage">
        <span aria-hidden="true" className="absolute rounded-pill" style={GLOW} />
        <span aria-hidden="true" className="absolute rounded-pill" style={FLOOR} />
        {photo ? (
          <Photo
            src={photo}
            alt=""
            fetchPriority={index === 0 ? "high" : undefined}
            decoding="async"
            referrerPolicy="no-referrer"
            className="absolute size-full object-contain"
            style={{ inset: 0, padding: "56px 24px 52px" }}
          />
        ) : null}
        <div className="absolute flex items-center" style={{ left: 8, right: 8, top: 8 }}>
          <BackLink
            href="/"
            aria-label={t("back")}
            className="flex size-12 items-center justify-center rounded-pill text-text focus-ring"
          >
            <span className="flex size-10 items-center justify-center rounded-pill" style={FLOAT}>
              <ArrowLeftIcon />
            </span>
          </BackLink>
          <span className="flex-1" />
          {onShare ? (
            <button
              type="button"
              onClick={onShare}
              className="flex min-h-12 items-center rounded-pill text-text focus-ring"
            >
              <span
                className="flex h-10 items-center gap-s-2 rounded-pill text-body-s font-bold"
                style={{ ...FLOAT, padding: "0 14px 0 11px" }}
              >
                <ShareNodesIcon className="size-4" />
                {t("share")}
              </span>
            </button>
          ) : null}
        </div>
        {kind === "upcoming" ? (
          left === null ? null : (
            <span
              data-testid="chip"
              className="absolute inline-flex items-center gap-s-2 rounded-pill bg-indigo font-extrabold text-white tabular-nums"
              style={CHIP}
            >
              <StopwatchIcon className="size-4 text-mint" />
              {text.chip(chipWords(left))}
            </span>
          )
        ) : drop.status === "PAUSED" ? null : (
          // A paused drop says so on the bar; the pill has no paused word, and LIVE would be wrong (review D2).
          <span className="absolute" style={{ left: 12, bottom: 12 }}>
            <StatusPill kind={kind} />
          </span>
        )}
        {big.length > 1 ? (
          <span
            className="absolute inline-flex h-6 items-center rounded-pill px-s-3 text-micro font-bold text-white"
            style={COUNT}
          >
            {index + 1}/{big.length}
          </span>
        ) : null}
      </div>
      {thumbs.length > 1 ? (
        <div role="group" aria-label={t("photos")} className="flex gap-s-3 px-s-7 pt-s-4">
          {thumbs.map((url, i) => (
            <button
              key={`${i}-${url}`}
              type="button"
              aria-label={t("photoN", { n: i + 1 })}
              aria-pressed={i === index}
              onClick={() => setShown(i)}
              className="relative size-14 shrink-0 overflow-hidden rounded-box bg-stage focus-ring"
              style={{
                boxShadow:
                  i === index ? "0 0 0 2px var(--c-indigo)" : "inset 0 0 0 1px var(--c-line)",
              }}
            >
              <Photo
                src={url}
                alt=""
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="size-full object-contain p-s-1"
              />
            </button>
          ))}
        </div>
      ) : null}
    </>
  );
}
