"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useReducer,
  useRef,
  type ReactNode,
} from "react";
import { Button } from "../button/Button";
import { cx } from "../cx";

type SheetAction = {
  label: ReactNode;
  onClick: () => void;
  /** The second action's tone: `text` (link green, the default) or `plain` (indigo: a state's second action, G4). */
  variant?: "text" | "plain";
};

type SheetProps = {
  /** The parent owns the sheet: it opens and closes with this prop only. */
  open: boolean;
  /** Escape, a tap on the scrim, or the browser closing it — not while `primary.busy`. */
  onClose: () => void;
  title: ReactNode;
  children?: ReactNode;
  /**
   * The sheet's one big button; `busy` while the server answers (the sheet then can't be dismissed), with
   * `busyLabel` read to screen readers meanwhile (TalkBack doesn't announce `aria-busy`).
   */
  primary?: SheetAction & { busy?: boolean; busyLabel?: ReactNode; disabled?: boolean };
  /** The text button under it ("Not now"). */
  secondary?: SheetAction;
  /**
   * Which step of a flow the open sheet shows (A4 → A4b → Joined, F04b). When it changes while the sheet stays open,
   * focus moves to the new title, so the change is read out — one dialog throughout, so focus never falls to the page.
   */
  step?: string;
  /**
   * Where focus goes when the sheet closes and whatever opened it is gone — removed (a Join button replaced by "Go to
   * waiting room") or never there (a sheet that follows another opens with focus on the page). Without it focus would
   * fall to the page and nothing would be read (review A2, A3).
   */
  returnFocus?: () => HTMLElement | null | undefined;
  /**
   * Where focus goes when the sheet closes, ahead of whatever opened it — for an action whose answer replaced what the
   * user was on (a break taken: G6 took the page's top, F10a A1). Asked at the moment focus returns, so it can name an
   * element that appeared meanwhile; nothing from it → the opener, as usual.
   */
  focusOnClose?: () => HTMLElement | null | undefined;
};

/**
 * A bottom sheet (design-spec §3): scrim, 24 px top radius, a 40 × 4 grabber, title, content (a `SheetRows`
 * card), the primary button and a text button. It is a native `<dialog>` opened with `showModal()`, so the
 * browser keeps focus inside, handles Escape, puts it above the pinned bottom bar and makes the page inert. It
 * opens with focus on its title (one Enter never pays) and gives focus back to whatever opened it. While the primary action is busy nothing dismisses it, so the server's answer is
 * never hidden (CLAUDE.md rule 2).
 */
export function Sheet({
  open,
  onClose,
  title,
  children,
  primary,
  secondary,
  step,
  returnFocus: fallbackFocus,
  focusOnClose,
}: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const busy = primary?.busy === true;
  // Bumped when the browser closed the sheet and we reported it: if the parent keeps `open`, it shows again.
  const [closedByBrowser, noteBrowserClose] = useReducer((n: number) => n + 1, 0);

  // The dialog's own events read the latest props (they are bound once).
  const latest = useRef({ open, busy, onClose, fallbackFocus, focusOnClose });
  useLayoutEffect(() => {
    latest.current = { open, busy, onClose, fallbackFocus, focusOnClose };
  });

  /**
   * Show it, starting on the title — not the first button, which is often the paid action. Without scrolling: the
   * panel is still sliding in, so a scroll to the title would leave it hidden above once the slide ends (F04b).
   */
  const show = useCallback((dialog: HTMLDialogElement) => {
    dialog.showModal();
    heading.current?.focus({ preventScroll: true });
  }, []);
  const returnFocus = useCallback(() => {
    const target = opener.current;
    opener.current = null;
    const preferred = latest.current.focusOnClose?.();
    if (preferred?.isConnected) preferred.focus({ preventScroll: true });
    else if (target && target.isConnected && target !== document.body) target.focus();
    else latest.current.fallbackFocus?.()?.focus();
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

  // A new step in the same open dialog: start on its title, as a newly opened sheet does.
  const shownStep = useRef(step);
  useLayoutEffect(() => {
    if (shownStep.current === step) return;
    shownStep.current = step;
    if (open && ref.current?.open) heading.current?.focus({ preventScroll: true });
  }, [open, step]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const onCancel = (event: Event) => {
      event.preventDefault(); // the parent decides
      if (!latest.current.busy) latest.current.onClose();
    };
    // The dialog closed: because the parent said so, or the browser did (a forced Escape).
    const onNativeClose = () => {
      const { open: wanted, busy: waiting, onClose: report } = latest.current;
      if (wanted && waiting) return show(dialog);
      if (wanted) {
        report();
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
      // Unmounted while open (`{show && <Sheet open />}`, a route change): no close event comes, so give focus
      // back here. A detached node means a real unmount, not StrictMode's rehearsal.
      if (dialog.open && !dialog.isConnected) returnFocus();
    };
  }, [show, returnFocus]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      // A tap on the scrim lands on the <dialog> itself (its ::backdrop); taps inside land on the panel.
      onClick={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
      className={cx(
        "fixed inset-x-0 top-auto bottom-0 m-0 max-h-[92dvh] w-full max-w-none overflow-y-auto",
        "border-0 bg-transparent p-0 text-indigo backdrop:bg-overlay",
      )}
    >
      {/* Only while open: a closed sheet's content would keep rendering and running in the background. */}
      {open ? (
        <div className="rounded-t-sheet bg-white px-4 pt-2 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-sheet motion-safe:animate-sheet-in">
          <div aria-hidden="true" className="mx-auto mb-4 h-1 w-10 rounded-full bg-line" />
          <h2 id={titleId} ref={heading} tabIndex={-1} className="text-v2-title outline-none">
            {title}
          </h2>
          {children ? <div className="mt-4">{children}</div> : null}
          {primary || secondary ? (
            <div className="mt-5 flex flex-col gap-1">
              {primary ? (
                <Button
                  onClick={primary.onClick}
                  busy={busy}
                  busyLabel={primary.busyLabel}
                  disabled={primary.disabled}
                >
                  {primary.label}
                </Button>
              ) : null}
              {secondary ? (
                <Button
                  variant={secondary.variant ?? "text"}
                  size="md"
                  onClick={secondary.onClick}
                  disabled={busy}
                >
                  {secondary.label}
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </dialog>
  );
}

type SheetRow = {
  label: ReactNode;
  /** Already formatted (`etb(santim)`): the sheet never formats money itself. */
  value: ReactNode;
  /** `strong` for the row the user decides on (e.g. the max a drop can cost). */
  tone?: "default" | "strong";
};

/** The sheet's summary card: label / value rows (A4 "Entry fee ETB 10 · From your balance ETB 85 → 75"). */
export function SheetRows({ rows }: { rows: SheetRow[] }) {
  return (
    <dl className="rounded-lg bg-paper px-4 py-1">
      {rows.map((row, i) => (
        <div
          key={i}
          className="flex items-baseline justify-between gap-3 border-b border-line py-3 last:border-0"
        >
          <dt
            className={cx(
              "text-v2-para",
              row.tone === "strong" ? "font-bold text-indigo" : "text-text-3",
            )}
          >
            {row.label}
          </dt>
          <dd
            className={cx(
              "text-right text-v2-para font-bold",
              row.tone === "strong" ? "text-indigo" : "text-text-2",
            )}
          >
            {row.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
