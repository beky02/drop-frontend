"use client";

// Whether the window is desktop-wide (F93: the owner's handover, 1024 px and wider), for the choices CSS can't make:
// whether to load a desktop chunk (the shell's chrome, the guest Home's page, the Drops tab's layout: F94 plan D21),
// never two trees hidden by CSS. In the shell since F94: the shell mounts its chrome by it. The query is Tailwind's
// `lg` (64rem), the breakpoint the shell and the sign-in modal use, so the JS and the CSS switch at the same width even
// with a larger browser font. The exported HTML and the first render are the phone's (`false`).
import { useSyncExternalStore } from "react";
import { useDesktopFailed } from "./desktop-pages";

export const DESKTOP_QUERY = "(width >= 64rem)";

function subscribe(onChange: () => void) {
  if (typeof window.matchMedia !== "function") return () => {};
  const query = window.matchMedia(DESKTOP_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

const desktopNow = () =>
  typeof window.matchMedia === "function" && window.matchMedia(DESKTOP_QUERY).matches;

export function useDesktop(): boolean {
  return useSyncExternalStore(subscribe, desktopNow, () => false);
}

/**
 * Whether a page shows its desktop layout: desktop-wide, and no desktop chunk failed on this visit (F94 plan D19: the
 * shell has dropped its chrome then, so the page's phone layout goes back in the column). Every desktop page reads this.
 */
export function useDesktopLayout(): boolean {
  const desktop = useDesktop();
  const failed = useDesktopFailed();
  return desktop && !failed;
}

const noSubscription = () => () => {};

/**
 * Whether a loading screen draws the desktop page's skeleton (F98 plan D2): before the width is known (the exported HTML
 * and the hydration render: drawn beside the phone's, CSS shows it from 1024 px), and on a desktop-wide window. Not on a
 * phone once the width is known, and not after a desktop chunk failed on this visit (the phone at every width then).
 */
export function useDesktopLoading(): boolean {
  const known = useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );
  const desktop = useDesktopLayout();
  const failed = useDesktopFailed();
  return !failed && (!known || desktop);
}
