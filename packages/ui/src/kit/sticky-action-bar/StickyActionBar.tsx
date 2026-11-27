import type { ReactNode } from "react";

/**
 * Bottom padding for a page under a `StickyActionBar`, so its last content scrolls clear of the bar (the button, a
 * note that may wrap to two lines in Amharic, and the safe area).
 */
export const STICKY_ACTION_BAR_SPACE = "pb-[calc(10rem+env(safe-area-inset-bottom))]";

export type StickyActionBarProps = {
  /** Beside the button, on the left: the balance, or "You're in" (Detail). */
  left?: ReactNode;
  /** The screen's one main action, with its price on it (CLAUDE.md rule 7): a kit `Button`. */
  button: ReactNode;
  /** One short line under the button ("The entry fee is non-refundable"); its tone is the caller's. */
  note?: ReactNode;
};

/**
 * The pinned bottom bar (05-design-system §4, from V1's ActionBar): white with the top shadow, fixed to the bottom of
 * the screen above the safe area and never scrolled away; the left slot, the button, and an optional note under them.
 * Give the page {@link STICKY_ACTION_BAR_SPACE}. Sheets open above it.
 */
export function StickyActionBar({ left, button, note }: StickyActionBarProps) {
  return (
    <div data-sticky-action-bar className="fixed inset-x-0 bottom-0 z-10 bg-white shadow-sheet">
      <div className="mx-auto flex max-w-md flex-col gap-s-3 px-page-x pt-s-5 pb-[max(var(--s-6),env(safe-area-inset-bottom))]">
        <div className="flex items-center gap-s-5">
          {left ? (
            <div data-left className="min-w-0 shrink-0">
              {left}
            </div>
          ) : null}
          <div className="flex min-w-0 flex-1">{button}</div>
        </div>
        {note ? (
          <div data-note className="text-center text-caption text-text-3">
            {note}
          </div>
        ) : null}
      </div>
    </div>
  );
}
