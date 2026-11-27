"use client";

import { ToastCard, type ToastTone } from "./Toast";

export type ToastItem = { id: string; title: string; body?: string; tone?: ToastTone };

type ToastHostProps = {
  /** The toasts showing now, in the order given (the store owns them and their 4 s auto-hide, F24 plan D10). */
  toasts: readonly ToastItem[];
  /** A toast's close ×. */
  onDismiss: (id: string) => void;
};

/**
 * Where toasts appear (05-design-system §4 Toast: top-anchored): fixed under the top safe area, centred, 420 px at most
 * (§3's widest frame), stacked. It is the one live region for every toast, always mounted (a region added together
 * with its text often isn't read), polite, and not atomic, so each new toast is read alone and the ones still showing
 * aren't read again. Toasts inside it carry no role of their own (nested live regions get read twice). It doesn't take
 * taps itself, only its toasts do, so the page under the empty strip stays usable.
 */
export function ToastHost({ toasts, onDismiss }: ToastHostProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="false"
      className="pointer-events-none fixed inset-x-0 top-0 z-30 mx-auto flex w-full max-w-[420px] flex-col gap-s-3 px-page-x pt-[max(var(--s-3),env(safe-area-inset-top))]"
    >
      {toasts.map((toast) => (
        <div key={toast.id} className="pointer-events-auto">
          <ToastCard
            title={toast.title}
            body={toast.body}
            tone={toast.tone}
            onDismiss={() => onDismiss(toast.id)}
          />
        </div>
      ))}
    </div>
  );
}
