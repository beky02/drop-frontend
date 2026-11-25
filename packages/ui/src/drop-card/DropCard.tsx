"use client";

import { useFormatEtb, useT } from "@drop/i18n";
import { useId, type ComponentType, type ReactNode } from "react";
import { Button, buttonClass } from "../button/Button";
import { CheckIcon, ClockIcon } from "../icons";
import { safePhoto } from "../photo";

/** What `DropCard` passes to the app's link: `next/link` fits, so packages/ui never imports Next. */
export type CardLinkProps = {
  href: `/${string}`;
  className?: string;
  children: ReactNode;
  "aria-describedby"?: string;
};

type Action = "join" | "enter" | "joined" | "result" | "details";

type CardProps = {
  /** The product's name (`DropSummary.product.name`). */
  name: string;
  /** The product photo (`DropSummary.product.image`). Decorative: the name is right under it. */
  imageUrl: string;
  /**
   * The time badge on the photo — "Starts 8:00 PM" or a live clock: the caller's. A running clock must be its own
   * small component reading `useNow`, so a tick re-renders the badge only, never the card or the list.
   */
  badge: ReactNode;
  /** A live drop: the badge carries the red live dot instead of the clock icon. */
  live?: boolean;
  /** `none` leaves the clock icon out (an ended or paused drop's badge counts toward nothing). Default `clock`. */
  badgeIcon?: "clock" | "none";
  /** The name's heading level: 3 under a section heading (default), 2 straight under the page's h1 (Home). */
  headingLevel?: 2 | 3;
  /** People who joined (`registeredCount`). */
  joinedCount: number;
  /** The entry fee from the API, in santim: on the join button (rule 7); 0 reads "Join · Free" (§8.5). */
  entryFeeSantim: number;
  /**
   * `join` "Join · ETB 10" · `enter` "Enter live" · `joined` "Joined" (the caller sends it to the waiting room) ·
   * `result` "See result" (an ended drop) · `details` "See details" (a postponed drop: joining is closed, F04b).
   */
  action: Action;
  /** The first card above the fold on Home: load its photo at once (the page's largest paint), not lazily. */
  priority?: boolean;
};

type DropCardProps = CardProps &
  (
    | {
        /** The action does something here (a tap that waits for the server). */
        onAction: () => void;
        /** Waiting for the server: the button locks (spinner, `aria-busy`, "Please wait…" for screen readers). */
        busy?: boolean;
        href?: never;
        Link?: never;
      }
    | {
        /**
         * The action navigates (a11y A6): a link styled as the button, to this internal path (`/drop/?id=…`). Anything
         * that isn't a same-site path (`//host`, a scheme) renders no action.
         */
        href: `/${string}`;
        /** The app's link component (`next/link` in the mini-app); a plain `<a>` by default. */
        Link?: ComponentType<CardLinkProps>;
        onAction?: never;
        busy?: never;
      }
  );

function PlainLink({ children, ...props }: CardLinkProps) {
  return <a {...props}>{children}</a>;
}

/**
 * A same-site path only: `/drop/?id=…`, never `//evil.test` (protocol-relative), `/\evil.test`, or one hiding a tab,
 * CR, LF or space the URL parser strips (`/<tab>/evil.test` resolves to `//evil.test`; review SEC1). It must also
 * resolve on this origin.
 */
const BASE = "https://internal.invalid";
function internalPath(href: string): boolean {
  if (!/^\/(?![/\\])/.test(href) || /[\s\u0000-\u001f\u007f]/.test(href)) return false;
  try {
    return new URL(href, BASE).origin === BASE;
  } catch {
    return false;
  }
}

/**
 * A drop on Home (design-spec §3): the photo with its time badge, the name, "2,140 joined", and one action with
 * the price on it — a button (`onAction`) or, when it navigates, a link styled as one (`href`). Props in: the fee
 * arrives in santim and is formatted here.
 */
export function DropCard({
  name,
  imageUrl,
  badge,
  live = false,
  badgeIcon = "clock",
  headingLevel = 3,
  joinedCount,
  entryFeeSantim,
  action,
  onAction,
  busy = false,
  href,
  Link = PlainLink,
  priority = false,
}: DropCardProps) {
  const t = useT("home");
  const tc = useT("common");
  const photo = safePhoto(imageUrl);
  const etb = useFormatEtb();
  const nameId = useId();
  const label =
    action === "enter"
      ? t("enter")
      : action === "joined"
        ? t("joinedBtn")
        : action === "result"
          ? t("result")
          : action === "details"
            ? t("details")
            : entryFeeSantim === 0
              ? t("joinFree")
              : t("join", { fee: etb(entryFeeSantim) });
  const quiet = action === "joined" || action === "result" || action === "details";
  const Heading = headingLevel === 2 ? "h2" : "h3";
  const icon = action === "joined" ? <CheckIcon /> : undefined;

  return (
    <article aria-labelledby={nameId} className="rounded-card bg-white p-3">
      <div className="relative h-40 overflow-hidden rounded-btn bg-surface">
        {photo ? (
          <img
            src={photo}
            alt=""
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : undefined}
            decoding="async"
            referrerPolicy="no-referrer"
            className="size-full object-cover"
          />
        ) : null}
        <span className="absolute top-2 left-2 inline-flex min-h-8 items-center gap-1.5 rounded-full bg-white px-2.5 text-small font-bold text-indigo tabular-nums">
          {live ? (
            <span data-live-dot aria-hidden="true" className="size-2 rounded-full bg-phase-4" />
          ) : badgeIcon === "clock" ? (
            <ClockIcon className="size-4 text-v1-secondary" />
          ) : null}
          {badge}
        </span>
      </div>
      <Heading id={nameId} className="mt-3 text-title text-indigo">
        {name}
      </Heading>
      <p className="text-small text-v1-secondary">{t("joined", { count: joinedCount })}</p>
      {href === undefined ? (
        <Button
          className="mt-3"
          size="md"
          variant={quiet ? "secondary" : "primary"}
          icon={icon}
          busy={busy}
          busyLabel={tc("busy")}
          describedBy={nameId}
          onClick={onAction}
        >
          {label}
        </Button>
      ) : internalPath(href) ? (
        <Link
          href={href}
          aria-describedby={nameId}
          className={buttonClass({
            variant: quiet ? "secondary" : "primary",
            size: "md",
            className: "mt-3",
          })}
        >
          {icon}
          <span>{label}</span>
        </Link>
      ) : null}
    </article>
  );
}
