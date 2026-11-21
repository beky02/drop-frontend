import type { ReactNode } from "react";
import { cx } from "../cx";
import { CheckIcon, InfoIcon } from "../icons";

type ToastProps = {
  /** `info` (amber icon): "Too late." · `success` (green check): "Bid #5 placed." */
  tone: "info" | "success";
  title: ReactNode;
  body?: ReactNode;
};

/**
 * A dark toast (design-spec §3). Put it inside a {@link ToastSlot}: a live region added together with its text
 * isn't announced. The icon colours are the phase amber and green, which read on the dark toast (the status
 * colours are for light backgrounds).
 */
export function Toast({ tone, title, body }: ToastProps) {
  const Icon = tone === "info" ? InfoIcon : CheckIcon;
  return (
    <div className="flex items-start gap-3 rounded-btn bg-toast px-4 py-3 text-white shadow-toast">
      <Icon className={cx("mt-0.5", tone === "info" ? "text-phase-2" : "text-phase-1")} />
      <div className="min-w-0">
        <p className="text-body font-bold">{title}</p>
        {body ? <p className="text-small">{body}</p> : null}
      </div>
    </div>
  );
}

/**
 * Where toasts appear: always mounted, a polite `status` region, so each new toast is read out — and only the
 * new one (`aria-atomic="false"`; `status` would otherwise re-read every toast still showing).
 */
export function ToastSlot({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div role="status" aria-live="polite" aria-atomic="false" className={className}>
      {children}
    </div>
  );
}
