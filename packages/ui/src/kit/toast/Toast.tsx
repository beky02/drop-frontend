"use client";

import { useT } from "@drop/i18n";
import { cx } from "../../cx";
import { AlertIcon, CheckIcon, InfoIcon } from "../../icons";
import { CloseIcon } from "../icons";

export type ToastTone = "info" | "success" | "warn" | "error";

export type ToastProps = {
  /** The bold first words ("You're in."), always text: a tone is never told by its colour alone. */
  title: string;
  /** The line after it ("Entry ETB 10 paid."). */
  body?: string;
  tone?: ToastTone;
  /** Shows a close × (48 px, named "Close"). The 4 s auto-hide is the store's, not the toast's (F24 plan D10). */
  onDismiss?: () => void;
};

/** Each tone's tint and text colour (05-design-system §1), with an icon beside the text. */
const TONES = {
  info: { className: "bg-indigo-tint text-indigo", Icon: InfoIcon },
  success: { className: "bg-green-tint text-green-text", Icon: CheckIcon },
  warn: { className: "bg-amber-tint text-amber-text", Icon: AlertIcon },
  error: { className: "bg-red-tint text-red-text", Icon: AlertIcon },
} as const;

/**
 * One toast (05-design-system §4 Toast): a tinted card, the tone's icon, the bold title and its body on one run of
 * text, and an optional close ×. On its own it is a polite `status`; inside the {@link ToastHost} the host's one
 * always-mounted region announces it instead (a live region added together with its text is often not read).
 */
export function Toast(props: ToastProps) {
  return <ToastCard {...props} announce />;
}

/** The card itself; `announce` makes it its own `status` region (the host's toasts aren't: the host is). */
export function ToastCard({
  title,
  body,
  tone = "info",
  onDismiss,
  announce = false,
}: ToastProps & { announce?: boolean }) {
  const t = useT("common");
  const { className, Icon } = TONES[tone];
  return (
    <div
      role={announce ? "status" : undefined}
      data-tone={tone}
      className={cx("flex items-start gap-s-4 rounded-box px-s-6 py-s-5 shadow-sheet", className)}
    >
      <Icon />
      <p className="min-w-0 flex-1 text-body-s">
        <span className="font-bold">{title}</span>
        {body ? ` ${body}` : null}
      </p>
      {onDismiss ? (
        <button
          type="button"
          aria-label={t("close")}
          onClick={onDismiss}
          className="-my-s-5 -mr-s-5 flex size-tap-min shrink-0 items-center justify-center rounded-pill focus-ring"
        >
          <CloseIcon />
        </button>
      ) : null}
    </div>
  );
}
