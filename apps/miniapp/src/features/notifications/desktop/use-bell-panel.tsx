"use client";

// The desktop bell's panel (F108), from 1024 px on every page with the desktop chrome: the top bar's bell stays a link to
// `/me/notifications/` (plan D5, the page as the desktop's fallback), and a plain click opens the panel under it instead.
// A click with a modifier key or another button follows the link; a panel whose chunk can't load opens the page. The
// panel is a non-modal dialog (D6): Escape closes it and gives focus back to the bell; a press outside it, or focus
// leaving the bell and the panel, closes it where the user went; a new page closes it. The panel itself is its own lazy
// chunk (AC4): this file is all the top bar's chunk carries of it, with the frame shown while that chunk loads.
import { Skeleton } from "@drop/ui/kit";
import { usePathname, useRouter } from "next/navigation";
import {
  lazy,
  useCallback,
  useEffect,
  useId,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";
import { LazyBoundary } from "../../../components/lazy-boundary";
import type { ShellDeps } from "../../../shell/use-shell-data";
import styles from "./bell-panel.module.css";

const Panel = lazy(() => import("./bell-panel").then((module) => ({ default: module.BellPanel })));

/** The inbox's page: the bell's href and the panel's fallback. */
export const NOTIFICATIONS_PAGE = "/me/notifications/";

export interface BellPanelControls {
  /** The ref of the bell and its panel's box (`position: relative`): a press outside it closes the panel. */
  wrap: (element: HTMLDivElement | null) => void;
  /** The bell link's props: its click, and what it opens. */
  trigger: {
    onClick: (event: MouseEvent<HTMLAnchorElement>) => void;
    "aria-expanded": boolean;
    "aria-haspopup": "dialog";
    "aria-controls": string | undefined;
  };
  /** The panel while open (or its frame while its chunk loads), else nothing. */
  panel: ReactNode;
}

export function useBellPanel(deps: ShellDeps): BellPanelControls {
  const pathname = usePathname();
  const router = useRouter();
  const id = useId();
  const [box, wrap] = useState<HTMLDivElement | null>(null);
  // The page it was opened on. A new page closes it, and coming back (Back, Forward) doesn't reopen it: reset while
  // rendering, React's pattern for state that follows an input (no effect, no frame with the panel on the new page).
  const [openOn, setOpenOn] = useState<string | null>(null);
  if (openOn !== null && openOn !== pathname) setOpenOn(null);
  const open = openOn !== null && openOn === pathname;
  const close = useCallback(() => setOpenOn(null), []);

  useEffect(() => {
    if (!open || box === null) return;
    const outside = (event: PointerEvent) => {
      if (!(event.target instanceof Node) || !box.contains(event.target)) close();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      close();
      box.querySelector<HTMLElement>("a")?.focus();
    };
    // Tab out of the panel (or Shift+Tab off the bell): closed, focus where it went.
    const left = (event: FocusEvent) => {
      if (event.relatedTarget instanceof Node && !box.contains(event.relatedTarget)) close();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    box.addEventListener("focusout", left);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
      box.removeEventListener("focusout", left);
    };
  }, [open, close, box]);

  const onClick = (event: MouseEvent<HTMLAnchorElement>) => {
    // A new tab or window, or another button: the page, as any link.
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }
    event.preventDefault();
    setOpenOn(open ? null : pathname);
  };

  const fallBack = () => {
    close();
    router.push(NOTIFICATIONS_PAGE);
  };

  return {
    wrap,
    trigger: {
      onClick,
      "aria-expanded": open,
      "aria-haspopup": "dialog",
      "aria-controls": open ? id : undefined,
    },
    panel: open ? (
      <LazyBoundary holding={<Frame id={id} />} onFail={fallBack}>
        <Panel id={id} deps={deps} onClose={close} />
      </LazyBoundary>
    ) : null,
  };
}

/** While the panel's chunk loads: its frame, with the page's three skeleton rows. */
function Frame({ id }: { id: string }) {
  return (
    <div id={id} aria-busy="true" data-bell-panel="" className={styles.panel}>
      <div className={styles.state}>
        <div className="flex flex-col gap-s-3">
          <Skeleton variant="row" />
          <Skeleton variant="row" />
          <Skeleton variant="row" />
        </div>
      </div>
    </div>
  );
}
