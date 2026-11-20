"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cx } from "../cx";
import { Spinner } from "../icons";

/** How long a tap blocks the next one when the caller doesn't turn `busy` (a quick double tap is one tap). */
export const TAP_LATCH_MS = 500;

export type ButtonProps = {
  /** The label. A chargeable action puts its price here: "Pay ETB 10 & join" (CLAUDE.md rule 7). */
  children: ReactNode;
  onClick?: () => void;
  /** `primary` mint (the one big button) · `dark` indigo · `text` a link-coloured text button. */
  variant?: "primary" | "dark" | "text";
  /** `lg` 56 px (the screen's main action) · `md` 52 px. Never below 48 px. */
  size?: "lg" | "md";
  /** Waiting for the server: spinner, `aria-busy`, and taps do nothing until the caller clears it (rule 2). */
  busy?: boolean;
  disabled?: boolean;
  /** An icon before the label (decorative). */
  icon?: ReactNode;
  type?: "button" | "submit";
  className?: string;
  "data-testid"?: string;
};

const VARIANTS = {
  primary: "bg-mint text-indigo",
  dark: "bg-indigo text-white",
  text: "bg-transparent text-link",
} as const;

/** One fill and one text colour per state (two utilities of a kind would be decided by CSS order). */
function look(variant: keyof typeof VARIANTS, busy: boolean, disabled: boolean) {
  if (disabled) return variant === "text" ? "bg-transparent text-text-2" : "bg-line text-text-2";
  if (busy && variant === "primary") return "bg-mint-busy text-indigo";
  return VARIANTS[variant];
}

/**
 * The shared button. Busy and disabled use `aria-disabled` rather than `disabled`, so the button keeps focus and
 * its name while a request runs, and it ignores taps itself. A tap also latches until the caller's `busy`
 * changes (or {@link TAP_LATCH_MS}), so two taps before a mutation's pending state arrives still call
 * `onClick` once — a second tap would otherwise be a second action with its own idempotency key.
 */
export function Button({
  children,
  onClick,
  variant = "primary",
  size = "lg",
  busy = false,
  disabled = false,
  icon,
  type = "button",
  className,
  "data-testid": testId,
}: ButtonProps) {
  const latched = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // The caller has reacted (busy on, or the server answered): `busy` itself decides from here.
  useEffect(() => {
    latched.current = false;
    clearTimeout(timer.current);
  }, [busy]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const blocked = busy || disabled;
  const tap = () => {
    if (blocked || latched.current) return;
    latched.current = true;
    timer.current = setTimeout(() => {
      latched.current = false;
    }, TAP_LATCH_MS);
    onClick?.();
  };

  return (
    <button
      type={type}
      onClick={tap}
      aria-busy={busy || undefined}
      aria-disabled={blocked || undefined}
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
    </button>
  );
}
