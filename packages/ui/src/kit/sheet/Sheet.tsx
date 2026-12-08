"use client";

import { useT } from "@drop/i18n";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useReducer,
  useRef,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { cx } from "../../cx";
import { CloseIcon } from "../icons";

type SheetProps = {
  /** The parent owns the sheet: it opens and closes with this prop only. */
  open: boolean;
  /**
   * A request to close (Escape, back, ×, a tap on the overlay). The parent closes it by setting `open` to false, or
   * declines by keeping it open (a payment in flight: the server's answer is never hidden, CLAUDE.md rule 2).
   */
  onClose: () => void;
  /** The sheet's name: its heading, and the dialog's accessible name. */
  title: string;
  /** The product's picture beside the title (52 px tile on the stage colour), decorative. */
  thumbnail?: ReactNode;
  children?: ReactNode;
  /** The sheet's buttons, under its content (the screen passes its own: the price is on the button, rule 7). */
  footer?: ReactNode;
  /**
   * A desktop page's pop-up (the owner's desktop handover, F95): from 1024 px (`lg:`) a modal centred on the screen,
   * 480 px wide, rounded all round, with no grab handle, rising 8 px and fading in (F93's sign-in modal). Below 1024 px
   * the bottom sheet, as always. The same dialog, focus, trap and close rules either way.
   */
  modal?: boolean;
};

/** `modal` from 1024 px: the dialog centred (F93's `MODAL`), the panel rounded all round and fading up (`MODAL_PANEL`). */
const MODAL = "lg:top-0 lg:my-auto lg:h-fit lg:max-w-[480px]";
const MODAL_PANEL =
  "lg:rounded-sheet lg:pb-s-8 lg:duration-base lg:motion-safe:transition-[translate,opacity] lg:motion-safe:starting:translate-y-2 lg:motion-safe:starting:opacity-0";

/** What a Tab can land on (disabled controls and `tabindex="-1"` can't). */
const TABBABLE =
  'a[href], area[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [contenteditable=""], [contenteditable="true"], [tabindex]';
const tabbables = (root: HTMLElement) =>
  [...root.querySelectorAll<HTMLElement>(TABBABLE)].filter(
    (element) => element.tabIndex >= 0 && !element.closest("[inert], [hidden]"),
  );

/**
 * The V2 bottom sheet (05-design-system §4 BottomSheet; V2Join and V2Me draw it): the overlay, 24 px top corners, the
 * grab handle, a header with the thumbnail, the title (H2) and a 48 px close ×, then the content and the footer.
 *
 * A native `<dialog>` opened with `showModal()`, so the page behind is inert (TalkBack stays inside) and the sheet sits
 * in the top layer, above the pinned bars. On top of that it keeps Tab inside itself (from the last control to the
 * first and back, never out to the browser's own UI) and closes on Escape, both from its own key handler, which also
 * makes them testable in jsdom. The Android back gesture arrives as the dialog's `cancel` event. It opens with focus on
 * its title, not on a paid button (one Enter never pays), and gives focus back to whatever opened it.
 */
export function Sheet({
  open,
  onClose,
  title,
  thumbnail,
  children,
  footer,
  modal = false,
}: SheetProps) {
  const t = useT("common");
  const ref = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const titleId = useId();
  // Bumped when the browser closed the sheet and we reported it: if the parent keeps `open`, it shows again.
  const [closedByBrowser, noteBrowserClose] = useReducer((n: number) => n + 1, 0);
  // An Escape we handled from its keydown: the same key's `cancel`, where a browser still sends one, is not a second request.
  const escaped = useRef(false);

  // The dialog's own events read the latest props (they are bound once).
  const latest = useRef({ open, onClose });
  useLayoutEffect(() => {
    latest.current = { open, onClose };
  });

  /** Show it, starting on the title, without scrolling (the panel may still be sliding in). */
  const show = useCallback((dialog: HTMLDialogElement) => {
    dialog.showModal();
    heading.current?.focus({ preventScroll: true });
  }, []);
  const returnFocus = useCallback(() => {
    const target = opener.current;
    opener.current = null;
    if (target && target.isConnected && target !== document.body) target.focus();
  }, []);

  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      opener.current ??=
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      show(dialog);
    } else if (!open) {
      if (dialog.open) dialog.close();
      else returnFocus(); // the browser had already closed it
    }
  }, [open, closedByBrowser, show, returnFocus]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    // Escape where our keydown didn't see it, and the Android back gesture: the parent decides.
    const onCancel = (event: Event) => {
      event.preventDefault();
      if (!escaped.current) latest.current.onClose();
    };
    // The dialog closed: because the parent said so, or the browser forced it (a second back without a tap between).
    const onNativeClose = () => {
      // A close event queued before the sheet opened again (a browser queues it as a task): stale, not a forced close
      // of the open sheet (quality review Q3).
      if (dialog.open) return;
      if (latest.current.open) {
        latest.current.onClose();
        noteBrowserClose();
        return;
      }
      returnFocus();
    };
    dialog.addEventListener("cancel", onCancel);
    dialog.addEventListener("close", onNativeClose);
    return () => {
      dialog.removeEventListener("cancel", onCancel);
      dialog.removeEventListener("close", onNativeClose);
      // Unmounted while open (`{show && <Sheet open />}`, a route change): no close event comes, so give focus back
      // here. A detached node means a real unmount, not StrictMode's rehearsal.
      if (dialog.open && !dialog.isConnected) returnFocus();
    };
  }, [returnFocus]);

  const onKeyDown = (event: KeyboardEvent<HTMLDialogElement>) => {
    if (event.key === "Escape") {
      event.preventDefault(); // the browser's own cancel would close it before the parent decides
      escaped.current = true;
      setTimeout(() => {
        escaped.current = false;
      });
      onClose();
      return;
    }
    if (event.key !== "Tab") return;
    const panel = event.currentTarget;
    const items = tabbables(panel);
    const first = items[0];
    const last = items.at(-1);
    if (!first || !last) {
      event.preventDefault(); // nothing to move to: focus stays on the title
      return;
    }
    const active = document.activeElement;
    const outside = !(active instanceof Node) || !panel.contains(active);
    // From before the first control (the title) backwards, or from the last one forwards: wrap around.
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
      aria-labelledby={titleId}
      onKeyDown={onKeyDown}
      // A tap on the overlay lands on the <dialog> itself (its ::backdrop); taps inside land on the panel.
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className={cx(
        "fixed inset-x-0 top-auto bottom-0 mx-auto my-0 max-h-[92dvh] w-full max-w-[420px] overflow-y-auto",
        "border-0 bg-transparent p-0 text-text backdrop:bg-overlay",
        modal ? MODAL : undefined,
      )}
    >
      {/* Only while open: a closed sheet's content would keep rendering and running in the background. */}
      {open ? (
        <div
          className={cx(
            "rounded-t-sheet bg-white px-page-x-auth pt-s-4 pb-[max(var(--s-8),env(safe-area-inset-bottom))] shadow-sheet",
            // Slides up as it opens; not under reduced motion (and --m-base is 0 ms there anyway).
            "duration-base ease-standard motion-safe:transition-transform motion-safe:starting:translate-y-full",
            modal ? MODAL_PANEL : undefined,
          )}
        >
          <div
            aria-hidden="true"
            className={cx(
              "mx-auto h-1 w-10 rounded-pill bg-handle",
              modal ? "lg:hidden" : undefined,
            )}
          />
          <div className="mt-s-6 flex items-center gap-s-5">
            {thumbnail ? (
              <div className="relative size-13 shrink-0 overflow-hidden rounded-box bg-stage">
                {thumbnail}
              </div>
            ) : null}
            <h2
              id={titleId}
              ref={heading}
              tabIndex={-1}
              className="min-w-0 flex-1 text-h2 text-text outline-none"
            >
              {title}
            </h2>
            <button
              type="button"
              aria-label={t("close")}
              onClick={onClose}
              className="-mr-s-1 flex size-tap-min shrink-0 items-center justify-center rounded-pill text-text focus-ring"
            >
              <CloseIcon />
            </button>
          </div>
          {children ? <div className="mt-s-6">{children}</div> : null}
          {footer ? <div className="mt-s-8 flex flex-col gap-s-3">{footer}</div> : null}
        </div>
      ) : null}
    </dialog>
  );
}
