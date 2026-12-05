// The sign-in sheet's in-place moves on its history entry (F79), beside lib/back.tsx's sheets (F58). Here, in the
// sheet's own chunk, so every route's first load doesn't carry them (the 290 kB gate).
import { onSheetEntry, SHEET, SIGN_IN_SHEET } from "../../lib/back";

/** The state a sheet's entry keeps: the marker when the app put it over its page, else none. Fresh, so Next follows. */
const stateOf = (win: Window) => (onSheetEntry(win) ? { [SHEET]: true } : {});

/**
 * The open sheet's own params changed in place (the step): its entry stays what it was, over its page or not, so Back
 * still closes the whole sheet. A fresh state, as `pushSheet`'s, so `useSearchParams` follows.
 */
export function setSheetParams(params: Readonly<Record<string, string>>, win: Window = window) {
  const url = new URL(win.location.href);
  // A step's answer that lands after the sheet has gone (phone Back while it was out) changes nothing (review Q3).
  if (url.searchParams.get("sheet") !== SIGN_IN_SHEET) return;
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  win.history.replaceState(stateOf(win), "", url.href);
}

/**
 * The sheet's entry becomes `href`, another sheet on this same page (signed in, on to the drop's join sheet): over the
 * same page under it, never a second copy of that page. Resolved on this page's URL; never another origin.
 */
export function switchSheet(href: string, win: Window = window) {
  const url = new URL(href, win.location.href);
  if (url.origin !== win.location.origin) return;
  win.history.replaceState(stateOf(win), "", url.href);
}
