"use client";

// The sticky panel's top (F95 plan D5): 100 px (the 76 px top bar and the board's 24) while the panel fits the window;
// a panel taller than the window sticks once its foot is 24 px above the window's, so it never hides its own button or
// help row. Set on the element through the CSSOM, on the client only (no inline style in the exported HTML: CSP).
import { useEffect, type RefObject } from "react";

/** Under the 76 px top bar, the board's 24 px below it. */
export const PANEL_TOP = 100;
/** Room left under a panel taller than the window. */
const FOOT = 24;

export function useStickyTop(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const panel = ref.current;
    if (!panel) return;
    const place = () => {
      const top = Math.min(PANEL_TOP, window.innerHeight - panel.offsetHeight - FOOT);
      panel.style.setProperty("--panel-top", `${top}px`);
    };
    place();
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(place) : null;
    observer?.observe(panel);
    window.addEventListener("resize", place);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", place);
    };
  }, [ref]);
}
