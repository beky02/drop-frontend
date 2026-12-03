"use client";

import { useFormatEtb, useT } from "@drop/i18n";
import { useId, type ComponentType, type ReactNode } from "react";
import { cx } from "../../cx";
import { ChevronRightIcon } from "../../icons";
import { noBreak } from "../../no-break";
import { safePhoto } from "../../photo";
import { StatusPill } from "../status-pill/StatusPill";
import { PlainLink, type KitLinkProps } from "../link";
import { Photo } from "../../product-photo/Photo";

type DropCardProps = {
  /**
   * `live`: LIVE, and `clock` is the card's ClockPanel. `upcoming`: UPCOMING, and `clock` is the CountdownBoxes to the
   * start. `joined`: the same, the user is in (the CTA says so).
   */
  variant: "live" | "upcoming" | "joined";
  /**
   * The clock, a leaf the screen renders from its one ticker (core-ts `remainingMs` with the pong offset):
   * `<ClockPanel size="card" …/>` for a live drop, `<CountdownBoxes …/>` otherwise. A slot, so a tick re-renders only
   * the clock, never the card (V1's rule: a running clock is its own component).
   */
  clock: ReactNode;
  /** The product's name (`DropSummary.product.name`): the card's heading, and its link to the drop's Detail. */
  name: string;
  /** The product photo. Decorative: the name is right under it. Only an https (or inline) photo loads. */
  imageUrl?: string | null;
  /**
   * What the prize is worth, in santim from the API: "Prize worth ETB 35,000". `null` when the API has none
   * (`referencePriceSantim` is nullable): no prize column, the counts take the box.
   */
  prizeSantim: number | null;
  /** The drop's Detail (the app's `dropHref`): the whole card links here. */
  href: string;
  /**
   * The card's one action, the screen's copy and target ("Join · ETB 10", "Enter live drop", "You're in · waiting
   * room"). Its own link, above the card's. None when there is nothing to do here (a paused drop the user hasn't
   * joined, `joinOpen` false): the card still opens the Detail.
   */
  cta?: { label: string; href: string };
  /** The counts line beside the prize ("1,284 players · 312 bids"), the screen's. */
  meta?: ReactNode;
  /** Above an upcoming drop's countdown, the screen's: "Starts in · Tonight, 8:00 PM". */
  startLine?: ReactNode;
  /** A control in the stage's top-right corner, above the card's link: the upcoming card's "Remind me" bell. */
  corner?: ReactNode;
  /** The name's heading level: 3 under a section heading (default), 2 straight under the page's h1. */
  headingLevel?: 2 | 3;
  /** The first card above the fold: load its photo at once (the page's largest paint), not lazily. */
  priority?: boolean;
  /** The app's link component (`next/link` in the mini-app); a plain `<a>` by default. */
  Link?: ComponentType<KitLinkProps>;
};

/**
 * A drop on Home and Drops (05-design-system §4 "DropCard"; V2 of V1's DropCard): the photo on its stage with the
 * status pill and, floating over its foot, the clock (live) or the countdown (upcoming, joined); the name; "Prize
 * worth ETB 35,000" with the counts; one action with its price, the screen's. The whole card links to the drop's
 * Detail through the name's link, stretched over the card (one link, no link inside another); the CTA and the corner
 * control sit above it, each with its own target. Props in, no data: no clock of its own.
 */
export function DropCard({
  variant,
  clock,
  name,
  imageUrl,
  prizeSantim,
  href,
  cta,
  meta,
  startLine,
  corner,
  headingLevel = 3,
  priority = false,
  Link = PlainLink,
}: DropCardProps) {
  const t = useT("common");
  const etb = useFormatEtb();
  const nameId = useId();
  const photo = imageUrl ? safePhoto(imageUrl) : null;
  const Heading = headingLevel === 2 ? "h2" : "h3";

  return (
    <article
      aria-labelledby={nameId}
      data-variant={variant}
      className="relative flex flex-col gap-s-5 rounded-v2-card bg-white p-s-5 shadow-card"
    >
      <div className="relative h-62 overflow-hidden rounded-v2-btn bg-stage">
        {photo ? (
          <Photo
            src={photo}
            alt=""
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : undefined}
            decoding="async"
            referrerPolicy="no-referrer"
            className="absolute inset-x-0 top-0 h-40 w-full object-contain p-s-3"
          />
        ) : null}
        <span className="absolute top-s-5 left-s-5">
          <StatusPill kind={variant === "live" ? "live" : "upcoming"} />
        </span>
        <div className="absolute inset-x-s-4 bottom-s-4">
          {variant === "live" ? (
            clock
          ) : (
            <div className="rounded-v2-card bg-white px-s-5 py-s-4 shadow-float">
              {startLine ? (
                <div className="mb-s-2 text-caption font-semibold text-text-3">{startLine}</div>
              ) : null}
              {clock}
            </div>
          )}
        </div>
      </div>
      {corner ? <div className="absolute top-s-9 right-s-9 z-10">{corner}</div> : null}
      <Heading id={nameId} className="mx-s-1 text-v2-title text-text">
        {/* The stretched link: its ::after covers the card, so a tap anywhere opens the Detail. The inline link's own
            box gets 14 px above and below (no change to the line's layout), so it is a 48 px target too. */}
        <Link href={href} className="rounded-xs py-3.5 focus-ring after:absolute after:inset-0">
          {name}
        </Link>
      </Heading>
      {prizeSantim !== null || meta ? (
        <div
          className={cx(
            "grid gap-s-5 rounded-v2-card bg-paper px-s-6 py-s-5",
            prizeSantim !== null && meta ? "grid-cols-2" : undefined,
          )}
        >
          {prizeSantim !== null ? (
            <div className="min-w-0">
              <p className="text-caption text-text-3">{t("prizeWorth")}</p>
              <p className="mt-0.5 text-h3 font-extrabold text-text tabular-nums">
                {noBreak(etb(prizeSantim))}
              </p>
            </div>
          ) : null}
          {meta ? (
            <div
              className={cx(
                "flex min-w-0 flex-col justify-center gap-s-2 text-caption text-text-2",
                prizeSantim !== null ? "border-l border-line pl-s-5" : undefined,
              )}
            >
              {meta}
            </div>
          ) : null}
        </div>
      ) : null}
      {cta ? <CardAction cta={cta} nameId={nameId} Link={Link} /> : null}
    </article>
  );
}

/** The card's one action: its own link, above the card's stretched one. */
function CardAction({
  cta,
  nameId,
  Link,
}: {
  cta: { label: string; href: string };
  nameId: string;
  Link: ComponentType<KitLinkProps>;
}) {
  return (
    // Room for the circle on its side only: the Amharic label ("ወደ ቀጥታ ጨረታው ይግቡ") fits one line (F26b review D2).
    <Link
      href={cta.href}
      aria-describedby={nameId}
      className="relative z-10 flex min-h-btn-h items-center justify-center rounded-v2-btn bg-mint py-s-3 pr-14 pl-s-5 text-center text-body-l text-indigo focus-ring transition-colors duration-fast ease-standard active:bg-mint-pressed"
    >
      {cta.label}
      <span
        aria-hidden="true"
        className="absolute top-s-3 right-s-3 flex size-10 items-center justify-center rounded-pill bg-mint-pressed"
      >
        <ChevronRightIcon />
      </span>
    </Link>
  );
}
