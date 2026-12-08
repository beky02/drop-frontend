"use client";

// Whether the window is desktop-wide (F93: the owner's handover, 1024 px and wider), for the choices CSS can't make:
// whether to load a desktop chunk (the shell's chrome, the guest Home's page, the Drops tab's layout: F94 plan D21),
// never two trees hidden by CSS. In the shell since F94: the shell mounts its chrome by it. The query is Tailwind's
// `lg` (64rem), the breakpoint the shell and the sign-in modal use, so the JS and the CSS switch at the same width even
// with a larger browser font. The exported HTML and the first render are the phone's (`false`).
import { useSyncExternalStore } from "react";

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
