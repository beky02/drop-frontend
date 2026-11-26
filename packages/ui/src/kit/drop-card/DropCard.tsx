"use client";

import { useFormatEtb, useT } from "@drop/i18n";
import { useId, type ComponentType, type ReactNode } from "react";
import { cx } from "../../cx";
import { ChevronRightIcon } from "../../icons";
import { noBreak } from "../../no-break";
import { safePhoto } from "../../photo";
import { ClockPanel } from "../clock-panel/ClockPanel";
import { CountdownBoxes } from "../countdown-boxes/CountdownBoxes";
import type { PhaseKind } from "../phase-label/PhaseLabel";
import { StatusPill } from "../status-pill/StatusPill";

/** What the drop components pass to the app's link: `next/link` fits, so packages/ui never imports Next. */
export type DropLinkProps = {
  href: string;
  className?: string;
  children: ReactNode;
  "aria-describedby"?: string;
};

/** The default link: a plain `<a>`. */
export function PlainDropLink({ children, ...props }: DropLinkProps) {
  return <a {...props}>{children}</a>;
}

type CardProps = {
  /** The product's name (`DropSummary.product.name`): the card's heading, and its link to the drop's Detail. */
  name: string;
  /** The product photo. Decorative: the name is right under it. Only an https (or inline) photo loads. */
  imageUrl?: string | null;
  /** What the prize is worth, in santim from the API: "Prize worth ETB 35,000". */
  prizeSantim: number;
  /** The drop's Detail (the app's `dropHref`): the whole card links here. */
  href: string;
  /**
   * The card's one action, the screen's copy and target ("Join · ETB 10", "Enter live drop", "You're in · waiting
   * room"). Its own link, above the card's.
   */
  cta: { label: string; href: string };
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
  Link?: ComponentType<DropLinkProps>;
};

/** The time arrives from the screen's one ticker (core-ts `remainingMs` with the pong offset); the card only shows it. */
type DropCardProps = CardProps &
  (
    | {
        /** A live drop: LIVE and the card's clock panel, with the phase in words. */
        variant: "live";
        /** Time left on the server's clock, whole ms; `null` before the first pong (the clock's shape). */
        remainingMs: number | null;
        phaseKind: PhaseKind;
        /** What each bid puts the clock back to in this phase, in whole seconds. */
        resetS: number;
      }
    | {
        /** `upcoming`: UPCOMING and the countdown to the start. `joined`: the same, the user is in (the CTA says so). */
        variant: "upcoming" | "joined";
        /** Time left to the start on the server's clock, whole ms; `null` before the first pong (the boxes' shape). */
        remainingMs: number | null;
      }
  );

/**
 * A drop on Home and Drops (05-design-system §4 "DropCard"; V2 of V1's DropCard): the photo on its stage with the
 * status pill and, floating over its foot, the clock (live) or the countdown (upcoming, joined); the name; "Prize
 * worth ETB 35,000" with the counts; one action with its price, the screen's. The whole card links to the drop's
 * Detail through the name's link, stretched over the card (one link, no link inside another); the CTA and the corner
 * control sit above it, each with its own target. Props in, no data: no clock of its own.
 */
export function DropCard(props: DropCardProps) {
  const {
    variant,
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
    Link = PlainDropLink,
  } = props;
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
      <div className="relative h-62 overflow-hidden rounded-md bg-stage">
        {photo ? (
          <img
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
          {props.variant === "live" ? (
            <ClockPanel
              size="card"
              remainingMs={props.remainingMs}
              phaseKind={props.phaseKind}
              resetS={props.resetS}
            />
          ) : (
            <div className="rounded-v2-card bg-white px-s-5 py-s-4 shadow-float">
              {startLine ? (
                <div className="mb-s-2 text-caption font-semibold text-text-3">{startLine}</div>
              ) : null}
              <CountdownBoxes remainingMs={props.remainingMs} />
            </div>
          )}
        </div>
      </div>
      {corner ? <div className="absolute top-s-9 right-s-9 z-10">{corner}</div> : null}
      <Heading id={nameId} className="mx-s-1 text-v2-title text-text">
        {/* The stretched link: its ::after covers the card, so a tap anywhere opens the Detail. */}
        <Link href={href} className="rounded-xs focus-ring after:absolute after:inset-0">
          {name}
        </Link>
      </Heading>
      <div
        className={cx(
          "grid gap-s-5 rounded-md bg-paper px-s-6 py-s-5",
          meta ? "grid-cols-2" : undefined,
        )}
      >
        <div className="min-w-0">
          <p className="text-caption text-text-3">{t("prizeWorth")}</p>
          <p className="mt-0.5 text-h3 font-extrabold text-text tabular-nums">
            {noBreak(etb(prizeSantim))}
          </p>
        </div>
        {meta ? (
          <div className="flex min-w-0 flex-col justify-center gap-s-2 border-l border-line pl-s-5 text-caption text-text-2">
            {meta}
          </div>
        ) : null}
      </div>
      <Link
        href={cta.href}
        aria-describedby={nameId}
        className="relative z-10 flex min-h-btn-h items-center justify-center rounded-v2-btn bg-mint px-14 py-s-3 text-center text-body-l text-indigo focus-ring transition-colors duration-fast ease-standard active:bg-mint-pressed"
      >
        {cta.label}
        <span
          aria-hidden="true"
          className="absolute top-s-3 right-s-3 flex size-10 items-center justify-center rounded-pill bg-mint-pressed"
        >
          <ChevronRightIcon />
        </span>
      </Link>
    </article>
  );
}
