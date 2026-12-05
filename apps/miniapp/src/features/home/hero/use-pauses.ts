"use client";

// The hero's pauses from outside it (FRONTEND §3.4; F78 plan D14): scrolled off screen (IntersectionObserver), a hidden
// page (the app in the background), or the sign-in sheet open over Home (`?sheet=signin`). The ones it owns (a finger,
// the mouse, keyboard focus) are use-carousel.ts's.
import { useSearchParams } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { SIGN_IN_SHEET } from "../../../lib/back";

function subscribeVisibility(listener: () => void) {
  document.addEventListener("visibilitychange", listener);
  return () => document.removeEventListener("visibilitychange", listener);
}
const pageHidden = () => document.visibilityState === "hidden";

/** Whether something outside the hero pauses it, and the ref for the element watched on screen. */
export function useOutsidePauses(): [
  paused: boolean,
  watch: (element: HTMLElement | null) => void,
] {
  const sheet = useSearchParams().get("sheet") === SIGN_IN_SHEET;
  const hidden = useSyncExternalStore(subscribeVisibility, pageHidden, () => false);
  const [element, watch] = useState<HTMLElement | null>(null);
  const [offscreen, setOffscreen] = useState(false);
  useEffect(() => {
    // Without IntersectionObserver the hero counts as on screen.
    if (element === null || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry) setOffscreen(!entry.isIntersecting);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);
  return [sheet || hidden || offscreen, watch];
}
