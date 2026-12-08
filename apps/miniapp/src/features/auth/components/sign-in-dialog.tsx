"use client";

import { useLayoutEffect, useRef, type KeyboardEvent, type ReactNode } from "react";

/** What a Tab can land on (disabled controls and `tabindex="-1"` can't): the kit sheet's rule. */
const TABBABLE =
  'a[href], area[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [contenteditable=""], [contenteditable="true"], [tabindex]';
const tabbables = (root: HTMLElement) =>
  [...root.querySelectorAll<HTMLElement>(TABBABLE)].filter(
    (element) => element.tabIndex >= 0 && !element.closest("[inert], [hidden]"),
  );

/**
 * From 1024 px (the owner's desktop handover, F93 AC5): a modal centred on the screen, 480 px wide, rounded all round,
 * with no grabber; it rises 8 px and fades in rather than sliding up from the bottom. The same dialog, steps and rules.
 * Below 1024 px, the bottom sheet (420 px from 600 px, in the phone column).
 */
export const MODAL = "lg:top-0 lg:my-auto lg:h-fit lg:max-w-[480px]";
export const MODAL_PANEL =
  "lg:rounded-sheet lg:pb-s-8 lg:motion-safe:transition-[translate,opacity] lg:motion-safe:starting:translate-y-2 lg:motion-safe:starting:opacity-0";

/**
 * The sign-in sheet's bottom sheet (F79, D12): the kit `Sheet`'s behaviour with V3's own top (the DROP row over the
 * heading), which the kit's header can't draw. A native `<dialog>` opened with `showModal()` while mounted, so the page
 * behind is inert and dimmed and the sheet sits in the top layer; focus starts on its heading (`labelledBy`) and goes
 * back to whatever opened it. Tab stays inside; Escape, the dialog's `cancel` (Android's back gesture), a tap on the
 * overlay and the browser closing it on its own each ask `onClose`, which may decline (a request in flight).
 */
export function SignInDialog({
  onClose,
  labelledBy,
  children,
}: {
  onClose: () => void;
  labelledBy: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const latest = useRef(onClose);
  useLayoutEffect(() => {
    latest.current = onClose;
  });
  /** An Escape we handled from its keydown: the same key's `cancel`, where a browser still sends one, isn't a second. */
  const escaped = useRef(false);

  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    /** Our own close (unmount): not the browser's. */
    let closingHere = false;
    const show = () => {
      if (!dialog.open) dialog.showModal();
      document.getElementById(labelledBy)?.focus({ preventScroll: true });
    };
    show();
    const onCancel = (event: Event) => {
      event.preventDefault();
      if (!escaped.current) latest.current();
    };
    // The browser closed it (a second back gesture without a tap between): ask, and show it again if still wanted.
    const onNativeClose = () => {
      if (closingHere || dialog.open) return;
      latest.current();
      queueMicrotask(() => {
        if (dialog.isConnected && !closingHere) show();
      });
    };
    dialog.addEventListener("cancel", onCancel);
    dialog.addEventListener("close", onNativeClose);
    return () => {
      closingHere = true;
      dialog.removeEventListener("cancel", onCancel);
      dialog.removeEventListener("close", onNativeClose);
      if (dialog.open) dialog.close();
      if (opener && opener.isConnected && opener !== document.body) opener.focus();
    };
  }, [labelledBy]);

  const onKeyDown = (event: KeyboardEvent<HTMLDialogElement>) => {
    if (event.key === "Escape") {
      event.preventDefault(); // the browser's own cancel would close it before we decide
      escaped.current = true;
      setTimeout(() => {
        escaped.current = false;
      });
      latest.current();
      return;
    }
    if (event.key !== "Tab") return;
    const panel = event.currentTarget;
    const items = tabbables(panel);
    const first = items[0];
    const last = items.at(-1);
    if (!first || !last) {
      event.preventDefault();
      return;
    }
    const active = document.activeElement;
    const outside = !(active instanceof Node) || !panel.contains(active);
    const beforeFirst =
      active instanceof Node &&
      active !== first &&
      (first.compareDocumentPosition(active) & Node.DOCUMENT_POSITION_PRECEDING) !== 0;
    if (event.shiftKey ? outside || active === first || beforeFirst : outside || active === last) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby={labelledBy}
      onKeyDown={onKeyDown}
      // A tap on the overlay lands on the <dialog> itself (its ::backdrop); taps inside land on the panel.
      onClick={(event) => {
        if (event.target === event.currentTarget) latest.current();
      }}
      className={`fixed inset-x-0 top-auto bottom-0 mx-auto my-0 max-h-[94dvh] w-full max-w-[420px] overflow-y-auto border-0 bg-transparent p-0 text-text backdrop:bg-overlay ${MODAL}`}
    >
      <div
        className={`rounded-t-sheet bg-white px-page-x-auth pt-s-4 pb-[max(var(--s-8),env(safe-area-inset-bottom))] shadow-sheet duration-base ease-standard motion-safe:transition-transform motion-safe:starting:translate-y-full ${MODAL_PANEL}`}
      >
        <div aria-hidden="true" className="mx-auto h-1 w-10 rounded-pill bg-handle lg:hidden" />
        {children}
      </div>
    </dialog>
  );
}
