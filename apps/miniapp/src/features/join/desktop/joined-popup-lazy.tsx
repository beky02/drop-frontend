"use client";

// The desktop pop-up's "You're in!" step in its own chunk (F107b): no route's first load carries it. The drop page mounts
// it closed on desktop only, so the chunk comes in with the desktop page, before any join's 201. A chunk that can't
// load turns the desktop layouts off for the visit (`reportDesktopFailure`, F94 D19): the phone flow from then on, which
// lands a join on `/drop/joined` as before.
import { lazy, type ComponentProps } from "react";
import { LazyBoundary } from "../../../components/lazy-boundary";
import { reportDesktopFailure } from "../../../shell/desktop-pages";
import type { JoinedPopupPart } from "./joined-popup";

let loading: Promise<typeof import("./joined-popup")> | null = null;
/** The chunk, asked for once a visit: a second try if the first fails (one 3G drop). */
const load = () => (loading ??= import("./joined-popup").catch(() => import("./joined-popup")));

const Part = lazy(() => load().then((module) => ({ default: module.JoinedPopupPart })));

export function LazyJoinedPopup(props: ComponentProps<typeof JoinedPopupPart>) {
  return (
    <LazyBoundary onFail={reportDesktopFailure}>
      <Part {...props} />
    </LazyBoundary>
  );
}
