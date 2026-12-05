"use client";

// The parts V3's Home cards share (docs/drop-handoff-v3/FRONTEND.md §5; F77): the card itself (the one card style), the
// picture stage with the mint glow, the "✓ You're in" tag, the players line, the card's button or pill, and the
// server-offset clock for date lines.
import { serverNowMs } from "@drop/core-ts";
import { useFormatEtb, useT } from "@drop/i18n";
import { CheckIcon, useNow } from "@drop/ui";
import { Button, Photo, safePhoto, UsersIcon, type ButtonVariant } from "@drop/ui/kit";
import type { ReactNode, Ref } from "react";
import { ShellLink } from "../../shell/shell-link";
import { useServerOffset } from "../drops/live-slots";

/** The card's one action, priced from its drop (rule 7), or a guest's soft link to sign-in (F77 plan D13). */
export type CardButton = {
  label: string;
  href: `/${string}`;
  variant: ButtonVariant;
  /** Joined: the row card's green ✓ circle instead of a pill. */
  joined: boolean;
};

/** The server clock's now to the minute (the offset a followed drop saw; the phone's before any), for date lines. */
export function useServerMinute(fallbackMs: number): number {
  const now = useNow(60_000);
  const offset = useServerOffset();
  return now === null ? fallbackMs : serverNowMs({ clientNowMs: now, serverOffsetMs: offset ?? 0 });
}

/** The one card style (FRONTEND §1): white, radius 24, the 1 px inset line and the soft shadow. */
export function CardBox({
  children,
  labelledBy,
  state,
  refFor,
  className = "",
}: {
  children: ReactNode;
  labelledBy: string;
  /** The card's state, for tests and the screens' checks. */
  state: string;
  refFor?: Ref<HTMLElement>;
  className?: string;
}) {
  return (
    <article
      ref={refFor}
      aria-labelledby={labelledBy}
      data-card={state}
      className={`relative rounded-v3-card bg-white p-s-5 shadow-card-v3 inset-shadow-ring-1 ${className}`}
    >
      {children}
    </article>
  );
}

/** The product's picture on its light stage, with the mint glow behind it. */
export function Stage({
  imageUrl,
  priority,
  className,
  children,
}: {
  imageUrl: string | null | undefined;
  priority: boolean;
  /** Size and shape. */
  className: string;
  children?: ReactNode;
}) {
  const photo = imageUrl ? safePhoto(imageUrl) : null;
  return (
    <div className={`relative overflow-hidden bg-stage ${className}`}>
      <span aria-hidden="true" className="absolute inset-0 glow-mint" />
      {photo ? (
        <Photo
          src={photo}
          alt=""
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : undefined}
          decoding="async"
          referrerPolicy="no-referrer"
          className="absolute inset-0 size-full object-contain p-s-5"
        />
      ) : null}
      {children}
    </div>
  );
}

/** "✓ You're in" on a joined drop's picture. */
export function JoinedTag() {
  const t = useT("home");
  return (
    <span className="inline-flex h-pill-h items-center gap-s-1 rounded-pill bg-green-tint px-s-4 text-caption font-bold whitespace-nowrap text-green-text">
      <CheckIcon className="size-4" />
      {t("youreIn")}
    </span>
  );
}

/** The players line's count, bold with the people icon: "2,140 players", or a live drop's "1,284 bidding". */
export function Players({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-s-2 font-bold text-text">
      <UsersIcon className="size-4 text-text-2" />
      {children}
    </span>
  );
}

/** "ETB 85,000": the prize, bold, never wrapped inside the amount. */
export function Prize({ santim, className }: { santim: number; className: string }) {
  const etb = useFormatEtb();
  return (
    <span className={`font-extrabold whitespace-nowrap text-text tabular-nums ${className}`}>
      {etb(santim)}
    </span>
  );
}

/** The short card's full-width button, above the card's stretched link. */
export function CardAction({ action, describedBy }: { action: CardButton; describedBy: string }) {
  return (
    <div className="relative z-10 mt-s-5">
      <Button
        href={action.href}
        variant={action.variant}
        compact
        describedBy={describedBy}
        Link={ShellLink}
      >
        {action.label}
      </Button>
    </div>
  );
}

/** The row card's pill (48 px, the price on it, F77 plan D1), or the green ✓ circle of a joined drop. */
export function RowAction({ action, describedBy }: { action: CardButton; describedBy: string }) {
  if (action.joined) {
    return (
      <ShellLink
        href={action.href}
        aria-label={action.label}
        aria-describedby={describedBy}
        className="relative z-10 ml-auto flex size-tap-min shrink-0 items-center justify-center rounded-pill bg-green-tint text-green-text focus-ring"
      >
        <CheckIcon className="size-5" />
      </ShellLink>
    );
  }
  const look =
    action.variant === "soft"
      ? "bg-mint-soft text-link inset-shadow-ring-soft active:bg-green-tint"
      : "bg-mint text-indigo active:bg-mint-pressed";
  return (
    <ShellLink
      href={action.href}
      aria-describedby={describedBy}
      className={`relative z-10 ml-auto inline-flex min-h-tap-min shrink-0 items-center rounded-pill px-s-6 text-body-s font-bold whitespace-nowrap focus-ring ${look}`}
    >
      {action.label}
    </ShellLink>
  );
}
