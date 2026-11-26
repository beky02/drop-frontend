"use client";

import type { ComponentType, ReactNode } from "react";
import { cx } from "../../cx";
import { AlertIcon, InfoIcon, WifiOffIcon } from "../../icons";

export type BannerTone = "info" | "warn" | "error" | "offline";

/** A router link's props (the app passes `next/link`; packages/ui never imports Next). */
export type BannerLinkProps = { href: string; className?: string; children: ReactNode };

export type BannerAction = {
  label: string;
  /** A button… */
  onClick?: () => void;
  /** …or a link, when it goes somewhere. */
  href?: string;
};

type BannerProps = {
  tone: BannerTone;
  /** The line ("Reconnecting… your bids are safe."); or `children` for richer text. */
  text?: string;
  children?: ReactNode;
  action?: BannerAction;
  /** The app's router link for `action.href`; a plain `<a>` by default. */
  Link?: ComponentType<BannerLinkProps>;
};

/** Each tone's surface, text colour and icon (05-design-system §1); the text always says what it is. */
const TONES = {
  info: { className: "bg-indigo-tint text-indigo", Icon: InfoIcon },
  warn: { className: "bg-amber-tint text-amber-text", Icon: AlertIcon },
  error: { className: "bg-red-tint text-red-text", Icon: AlertIcon },
  offline: { className: "border-b border-line bg-paper text-text-2", Icon: WifiOffIcon },
} as const;

const ACTION =
  "focus-ring -mr-s-3 flex min-h-tap-min min-w-tap-min shrink-0 items-center justify-center rounded-sm px-s-3 text-caption font-bold underline underline-offset-2";

function PlainLink({ children, ...props }: BannerLinkProps) {
  return <a {...props}>{children}</a>;
}

/**
 * A full-width strip under the app bar (05-design-system §4 Banner: reconnecting, final phase soon): the tone's icon,
 * its line and an optional action (a button, or a link with `href`), 48 px tall at least, the action's hit area too.
 *
 * It is not a live region itself: a region added together with its text is often not read, and a banner that stays
 * while its words change (offline → back) would be read on every render. A screen that must announce one renders it
 * inside its own always-mounted `status` region (as the live room does for its toasts), so it decides what is news.
 */
export function Banner({ tone, text, children, action, Link = PlainLink }: BannerProps) {
  const { className, Icon } = TONES[tone];
  return (
    <div
      data-tone={tone}
      className={cx("flex min-h-tap-min w-full items-center gap-s-4 px-page-x", className)}
    >
      <Icon />
      <p className="min-w-0 flex-1 py-s-5 text-caption font-semibold">{children ?? text}</p>
      {action?.href ? (
        <Link href={action.href} className={ACTION}>
          {action.label}
        </Link>
      ) : action ? (
        <button type="button" onClick={action.onClick} className={ACTION}>
          {action.label}
        </button>
      ) : null}
    </div>
  );
}
