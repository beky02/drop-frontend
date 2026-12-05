"use client";

import { useT } from "@drop/i18n";
import type { ReactNode } from "react";
import { useTapLatch } from "../../button/use-tap-latch";
import { cx } from "../../cx";
import { Spinner } from "../../icons";
import { PlainLink, type KitLink } from "../link";

/**
 * `primary` mint, 56 px (the screen's one main action) · `strong` indigo, 56 px ("Top up & join") · `secondary` white
 * with the indigo ring, 48 px · `quiet` white with the 1 px line, 48 px · `danger-text` red text (Log out) · `link`
 * link-coloured text ("Change", "Bid prices") · `soft` V3's soft guest button, mint tint with its 1.5 px line (Join while
 * signed out, so Sign up free stays the one strong button; FRONTEND §1) · `joined` the green "You're in · waiting room".
 */
export type ButtonVariant =
  "primary" | "strong" | "secondary" | "quiet" | "danger-text" | "link" | "soft" | "joined";

type CommonProps = {
  /** The label. A chargeable action puts its price here: "Join · ETB 10" (CLAUDE.md rule 7). */
  children: ReactNode;
  variant?: ButtonVariant;
  /** An icon before the label (decorative). */
  icon?: ReactNode;
  /** Layout only (margin, a width for a text variant): a colour here would fight the state's own. */
  className?: string;
  /** A card's button (V3, FRONTEND §5.1): 48 px tall with the box radius, whatever the variant's own height. */
  compact?: boolean;
};

type ActionProps = CommonProps & {
  href?: undefined;
  Link?: undefined;
  onClick?: () => void;
  /** Waiting for the server: spinner, `aria-busy`, taps do nothing until the caller clears it (rule 2). */
  loading?: boolean;
  /**
   * Read to screen readers while loading, after the label, which stays (with its price): "Placing bid…". TalkBack
   * doesn't announce `aria-busy`. "Please wait…" when not given.
   */
  busyLabel?: ReactNode;
  disabled?: boolean;
  type?: "button" | "submit";
  /** The id of an element that says what the button acts on (a card's name): read after its label. */
  describedBy?: string;
  "data-testid"?: string;
};

/** A link drawn as a button (a CTA that navigates): never loading or disabled. */
type LinkProps = CommonProps & {
  href: `/${string}`;
  Link?: KitLink;
  onClick?: undefined;
  loading?: undefined;
  busyLabel?: undefined;
  disabled?: undefined;
  type?: undefined;
  /** The id of an element that says what the link acts on (a card's name): read after its label. */
  describedBy?: string;
  "data-testid"?: undefined;
};

export type ButtonProps = ActionProps | LinkProps;

/** Size, shape and type per variant. Text variants keep a 48 px hit area. */
const SHAPE: Record<ButtonVariant, string> = {
  primary: "w-full min-h-btn-h rounded-v2-btn px-s-8 text-body-l",
  strong: "w-full min-h-btn-h rounded-v2-btn px-s-8 text-body-l",
  secondary: "w-full min-h-btn-h-2 rounded-box px-s-7 text-body-s font-bold",
  quiet: "w-full min-h-btn-h-2 rounded-box px-s-7 text-body-s font-bold",
  "danger-text": "min-h-tap-min min-w-tap-min rounded-sm px-s-3 text-body-s font-bold",
  link: "min-h-tap-min min-w-tap-min rounded-sm px-s-3 text-body-s font-semibold",
  soft: "w-full min-h-btn-h rounded-v2-btn px-s-8 text-body-l",
  joined: "w-full min-h-btn-h rounded-v2-btn px-s-8 text-body-l",
};

/** `compact`: a card's 48 px button (the full-width variants only). */
const COMPACT = "w-full min-h-btn-h-2 rounded-box px-s-7 text-body-l";

/** The resting look, and the pressed one (only while the button takes taps). */
const LOOK: Record<ButtonVariant, { rest: string; pressed: string }> = {
  primary: { rest: "bg-mint text-indigo", pressed: "active:bg-mint-pressed" },
  strong: { rest: "bg-indigo text-white", pressed: "active:bg-indigo-2" },
  secondary: { rest: "bg-white text-indigo inset-shadow-ring-focus", pressed: "active:bg-paper" },
  quiet: { rest: "bg-white text-indigo inset-shadow-ring-1", pressed: "active:bg-paper" },
  "danger-text": { rest: "bg-transparent text-red-text", pressed: "active:bg-red-tint" },
  link: { rest: "bg-transparent text-link", pressed: "active:bg-line-soft" },
  soft: { rest: "bg-mint-soft text-link inset-shadow-ring-soft", pressed: "active:bg-green-tint" },
  joined: { rest: "bg-green-tint text-green-text", pressed: "active:bg-line-soft" },
};

const TEXT_ONLY: readonly ButtonVariant[] = ["danger-text", "link"];

/** One fill and one text colour per state (two utilities of a kind would be decided by CSS order). */
function look(variant: ButtonVariant, loading: boolean, disabled: boolean) {
  if (disabled)
    return TEXT_ONLY.includes(variant)
      ? "bg-transparent text-disabled-text"
      : "bg-disabled-bg text-disabled-text";
  return loading ? LOOK[variant].rest : cx(LOOK[variant].rest, LOOK[variant].pressed);
}

function base(variant: ButtonVariant, compact = false) {
  return cx(
    "focus-ring inline-flex items-center justify-center gap-s-3 text-center",
    "transition-colors duration-fast ease-standard",
    compact && !TEXT_ONLY.includes(variant) ? COMPACT : SHAPE[variant],
  );
}

/**
 * The kit's button (05-design-system §4). Loading and disabled use `aria-disabled`, not `disabled`, so the button
 * keeps focus and its name while a request runs, and it ignores taps itself. A tap also latches for `TAP_LATCH_MS`
 * (V1's `useTapLatch`), so a double tap calls `onClick` once even when `loading` arrives late; a blocked tap cancels
 * the click's default too, so a `type="submit"` button never submits its form. With `href` it is a link drawn the same
 * way (the app's `Link`).
 */
export function Button(props: ButtonProps) {
  return props.href !== undefined ? <LinkButton {...props} /> : <ActionButton {...props} />;
}

function ActionButton({
  children,
  variant = "primary",
  icon,
  className,
  compact,
  "data-testid": testId,
  onClick,
  loading = false,
  busyLabel,
  disabled = false,
  type = "button",
  describedBy,
}: ActionProps) {
  const t = useT("common");
  const blocked = loading || disabled;
  const tap = useTapLatch(onClick, blocked);
  return (
    <button
      type={type}
      onClick={tap}
      aria-busy={loading || undefined}
      aria-disabled={blocked || undefined}
      aria-describedby={describedBy}
      data-testid={testId}
      className={cx(base(variant, compact), look(variant, loading, disabled), className)}
    >
      {loading ? <Spinner /> : icon}
      <span>{children}</span>
      {loading ? (
        <>
          {" "}
          <span className="sr-only">{busyLabel ?? t("busy")}</span>
        </>
      ) : null}
    </button>
  );
}

function LinkButton({
  children,
  variant = "primary",
  icon,
  className,
  compact,
  href,
  describedBy,
  Link = PlainLink,
}: LinkProps) {
  return (
    <Link
      href={href}
      aria-describedby={describedBy}
      className={cx(base(variant, compact), look(variant, false, false), className)}
    >
      {icon}
      <span>{children}</span>
    </Link>
  );
}
