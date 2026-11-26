import type { ReactNode } from "react";

/**
 * Bottom padding for a page under an `ActionBar`, so its last content scrolls clear of the bar (the button, one line
 * of text and the safe area).
 */
export const ACTION_BAR_SPACE = "pb-[calc(10rem+env(safe-area-inset-bottom))]";

/**
 * The pinned bottom bar (design-spec §1.3, §4 A3 "sticky Join"): white, a 24 px top radius and the sheet shadow, fixed
 * to the bottom of the screen and never scrolled away; holds the screen's one big button and its line. Give the page
 * {@link ACTION_BAR_SPACE}. Sheets open above it (`showModal`).
 */
export function ActionBar({ children }: { children: ReactNode }) {
  return (
    <div data-action-bar className="fixed inset-x-0 bottom-0 z-10">
      <div className="mx-auto flex max-w-md flex-col gap-2 rounded-t-sheet bg-white px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-v1-sheet">
        {children}
      </div>
    </div>
  );
}
