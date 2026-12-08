"use client";

// The desktop gallery (F95 plan D7; the boards' white card): the 440 px stage with the product's `image` (1,080 px:
// drop-backend's PM, 8 Dec — no larger one in the contract), the status chip, "i/N", the timer chip, and 88 px
// thumbnails. The timer chip counts to the start for everyone on the server's clock; on a running drop it is the
// room's or the lobby's clock, red, signed in only and while the socket speaks (no live clock for guests). The big
// photo opens a full-screen viewer (a native dialog: ‹ › and ←/→, Esc and ✕ close, focus back on the photo).
import type { Schemas } from "@drop/api";
import { formatCountdown, remainingMs } from "@drop/core-ts";
import { useT } from "@drop/i18n";
import type { LiveDrop } from "@drop/live";
import { useNowSelect } from "@drop/ui";
import { Photo, lineIcon } from "@drop/ui/kit";
import { memo, useRef, useState, type KeyboardEvent } from "react";
import { chipWords } from "../countdown-words";
import { StopwatchIcon } from "../detail-icons";
import { photosOf, statusKind, useCountdownText } from "../detail-stage";
import { useHeldClock } from "../use-held-clock";
import styles from "./desktop.module.css";

const CloseIcon = /*#__PURE__*/ lineIcon("CloseIcon", <path d="M6 6l12 12M18 6L6 18" />);
const PrevIcon = /*#__PURE__*/ lineIcon("PrevIcon", <path d="M15 6l-6 6 6 6" />);
const NextIcon = /*#__PURE__*/ lineIcon("NextIcon", <path d="M9 6l6 6-6 6" />);

const STATUS_WORD = {
  live: "statusLive",
  upcoming: "statusUpcoming",
  ended: "statusEnded",
} as const;

/** The upcoming chip: days and hours, hours and minutes, then the clock, on the shared ticker (rule 4). */
function StartChip({
  startAt,
  serverOffsetMs,
}: {
  startAt: string;
  serverOffsetMs: number | null;
}) {
  const text = useCountdownText();
  const words = useNowSelect(250, (clientNowMs) =>
    clientNowMs === null
      ? null
      : text.chip(
          chipWords(
            remainingMs({
              deadlineMs: Date.parse(startAt),
              clientNowMs,
              serverOffsetMs: serverOffsetMs ?? 0,
            }),
          ),
        ),
  );
  if (words === null) return null;
  return (
    <span aria-hidden="true" data-testid="chip" data-kind="upcoming" className={styles.timer}>
      <StopwatchIcon className="size-5 text-mint" />
      {words}
    </span>
  );
}

/**
 * The running chip: the socket's clock, red, only while there is one to show; held and dimmed while the socket isn't
 * speaking (never a live-looking clock, TDD §9; review L2).
 */
function LiveChip({ live }: { live: LiveDrop }) {
  const clock = useHeldClock(live);
  if (clock.ms === null) return null;
  return (
    <span
      aria-hidden="true"
      data-testid="chip"
      data-kind="live"
      data-stale={clock.stale ? "" : undefined}
      className={styles.timer}
    >
      <StopwatchIcon className="size-5" />
      {formatCountdown(clock.ms)}
    </span>
  );
}

/** Memoised: Detail re-renders each second; the gallery's clocks have their own tickers (review Q4). */
export const Gallery = memo(function Gallery({
  drop,
  live,
  signedIn,
}: {
  drop: Schemas["DropDetail"];
  live: LiveDrop;
  signedIn: boolean;
}) {
  const t = useT("dropDetail");
  const more = useT("dropMore");
  const common = useT("common");
  const home = useT("home");
  const { big, thumbs } = photosOf(drop.product, { medium: false });
  const [shown, setShown] = useState(0);
  const index = shown < big.length ? shown : 0; // a re-read with fewer photos falls back to the first
  const photo = big[index] ?? null;
  const kind = statusKind(drop.status);
  const viewer = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const step = (by: number) => setShown((index + by + big.length) % big.length);

  const onViewerKey = (event: KeyboardEvent) => {
    if (big.length < 2) return;
    if (event.key === "ArrowRight") {
      event.preventDefault();
      step(1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      step(-1);
    }
  };

  return (
    <section data-testid="gallery" className={`${styles.card} ${styles.gallery}`}>
      <div className={styles.stage} data-testid="stage">
        <span aria-hidden="true" className={styles.floor} />
        {photo ? (
          <button
            ref={opener}
            type="button"
            aria-haspopup="dialog"
            // Not the thumbnail's "Photo n" (that one picks it; this one opens the viewer).
            aria-label={more("viewPhoto", { n: index + 1 })}
            onClick={() => viewer.current?.showModal()}
            className={`${styles.stageButton} focus-ring`}
          >
            <Photo
              src={photo}
              alt=""
              fetchPriority={index === 0 ? "high" : undefined}
              decoding="async"
              referrerPolicy="no-referrer"
              className={styles.stagePhoto}
            />
          </button>
        ) : null}
        {drop.status === "PAUSED" ? null : (
          <span data-kind={kind} className={styles.status}>
            {kind === "live" ? <span aria-hidden="true" className={styles.dot} /> : null}
            {/* A cancelled drop says so, as the panel's banner does (review D8). */}
            {drop.status === "CANCELLED" ? home("cancelled") : common(STATUS_WORD[kind])}
          </span>
        )}
        {kind === "upcoming" ? (
          <StartChip startAt={drop.startAt} serverOffsetMs={live.serverOffsetMs} />
        ) : drop.status === "LIVE" && signedIn ? (
          <LiveChip live={live} />
        ) : null}
        {big.length > 1 ? (
          <span aria-hidden="true" className={styles.count}>
            {index + 1}/{big.length}
          </span>
        ) : null}
      </div>
      {thumbs.length > 1 ? (
        <div role="group" aria-label={t("photos")} className={styles.thumbs}>
          {thumbs.map((url, i) => (
            <button
              key={`${i}-${url}`}
              type="button"
              aria-label={t("photoN", { n: i + 1 })}
              aria-pressed={i === index}
              onClick={() => setShown(i)}
              className={`${styles.thumb} focus-ring`}
            >
              <Photo
                src={url}
                alt=""
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
              />
            </button>
          ))}
        </div>
      ) : null}
      {photo ? (
        <dialog
          ref={viewer}
          aria-label={t("photos")}
          data-testid="viewer"
          onKeyDown={onViewerKey}
          onClose={() => opener.current?.focus()}
          className={styles.viewer}
        >
          <Photo
            src={photo}
            alt=""
            decoding="async"
            referrerPolicy="no-referrer"
            className={styles.viewerPhoto}
          />
          {/* Which photo shows, read out as it changes. */}
          <p role="status" className="sr-only">
            {t("photoN", { n: index + 1 })}
          </p>
          {big.length > 1 ? (
            <>
              <button
                type="button"
                aria-label={more("prevPhoto")}
                onClick={() => step(-1)}
                className={`${styles.viewerButton} ${styles.viewerPrev} focus-ring`}
              >
                <PrevIcon />
              </button>
              <button
                type="button"
                aria-label={more("nextPhoto")}
                onClick={() => step(1)}
                className={`${styles.viewerButton} ${styles.viewerNext} focus-ring`}
              >
                <NextIcon />
              </button>
              <p aria-hidden="true" className={styles.viewerCount}>
                {index + 1} / {big.length}
              </p>
            </>
          ) : null}
          <button
            type="button"
            aria-label={common("close")}
            onClick={() => viewer.current?.close()}
            className={`${styles.viewerButton} ${styles.viewerClose} focus-ring`}
          >
            <CloseIcon />
          </button>
        </dialog>
      ) : null}
    </section>
  );
});
