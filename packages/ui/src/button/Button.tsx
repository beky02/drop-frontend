"use client";

import type { ReactNode } from "react";
import { cx } from "../cx";
import { Spinner } from "../icons";
import { TAP_LATCH_MS, useTapLatch } from "./use-tap-latch";

export { TAP_LATCH_MS };

export type ButtonProps = {
  /** The label. A chargeable action puts its price here: "Pay ETB 10 & join" (CLAUDE.md rule 7). */
  children: ReactNode;
  onClick?: () => void;
  /**
   * `primary` mint (the one big button) · `dark` indigo · `secondary` quiet (surface fill, indigo text: a card's
   * "Joined") · `text` a link-coloured text button.
   */
  variant?: "primary" | "dark" | "secondary" | "text";
  /** `lg` 56 px (the screen's main action) · `md` 52 px. Never below 48 px. */
  size?: "lg" | "md";
  /** Waiting for the server: spinner, `aria-busy`, and taps do nothing until the caller clears it (rule 2). */
  busy?: boolean;
  /**
   * Read to screen readers while busy, next to the label (TalkBack doesn't announce `aria-busy`): "Placing bid…".
   * The visible label — with its price — stays.
   */
  busyLabel?: ReactNode;
  disabled?: boolean;
  /** An icon before the label (decorative). */
  icon?: ReactNode;
  type?: "button" | "submit";
  /** The id of an element that says what the button acts on (a card's name): read after its label. */
  describedBy?: string;
  /** Layout only (width, margin): a colour here would fight the state's own colours. */
  className?: string;
  "data-testid"?: string;
};

const VARIANTS = {
  primary: "bg-mint text-indigo",
  dark: "bg-indigo text-white",
  secondary: "bg-surface text-indigo",
  text: "bg-transparent text-link",
} as const;

/** One fill and one text colour per state (two utilities of a kind would be decided by CSS order). */
function look(variant: keyof typeof VARIANTS, busy: boolean, disabled: boolean) {
  if (disabled) return variant === "text" ? "bg-transparent text-text-2" : "bg-line text-text-2";
  if (busy && variant === "primary") return "bg-mint-busy text-indigo";
  return VARIANTS[variant];
}

/**
 * The shared button's look, for a link that acts as one (a card's action that navigates): the same shape, size and
 * colours as `<Button>` in its resting state. A link is never busy or disabled.
 */
export function buttonClass({
  variant = "primary",
  size = "lg",
  className,
}: Pick<ButtonProps, "variant" | "size" | "className">): string {
  return cx(
    "inline-flex w-full items-center justify-center gap-2 rounded-btn px-5 text-body font-bold",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo",
    size === "lg" ? "min-h-14" : "min-h-13",
    look(variant, false, false),
    className,
  );
}

/**
 * The shared button. Busy and disabled use `aria-disabled` rather than `disabled`, so the button keeps focus and
 * its name while a request runs, and it ignores taps itself. A tap also latches for {@link TAP_LATCH_MS}
 * (`useTapLatch`), so a double tap calls `onClick` once even when `busy` arrives late or the server answers inside
 * it. Callers set `busy` within that time (the tap's own state update or `mutation.isPending`). A blocked tap also
 * cancels the click's default action, so a `type="submit"` button never submits its form.
 */
export function Button({
  children,
  onClick,
  variant = "primary",
  size = "lg",
  busy = false,
  busyLabel,
  disabled = false,
  icon,
  type = "button",
  describedBy,
  className,
  "data-testid": testId,
}: ButtonProps) {
  const blocked = busy || disabled;
  const tap = useTapLatch(onClick, blocked);

  return (
    <button
      type={type}
      onClick={tap}
      aria-busy={busy || undefined}
      aria-disabled={blocked || undefined}
      aria-describedby={describedBy}
      data-testid={testId}
      className={cx(
        "inline-flex w-full items-center justify-center gap-2 rounded-btn px-5 text-body font-bold",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo",
        size === "lg" ? "min-h-14" : "min-h-13",
        look(variant, busy, disabled),
        className,
      )}
    >
      {busy ? <Spinner /> : icon}
      <span>{children}</span>
      {busy && busyLabel ? (
        <>
          {" "}
          <span className="sr-only">{busyLabel}</span>
        </>
      ) : null}
    </button>
  );
}
