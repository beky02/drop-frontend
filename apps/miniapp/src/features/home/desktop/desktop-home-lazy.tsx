"use client";

// The desktop guest Home's chunk boundary (F93): loaded only for a guest at 1024 px and wider (HomeScreen), so the
// phone's first load carries this file alone (the 300 kB gate, AC8). While it loads: the hero's place, blank on the
// paper (the shell holds the top bar's, F94). A chunk that fails (a dropped connection, an old deploy's chunk gone) shows
// the phone's guest Home instead, never Next's error page, and turns the shell's desktop chrome off for the visit so the
// phone page gets its column and BottomNav back (F94 plan D19).
import { lazy } from "react";
import { LazyBoundary } from "../../../components/lazy-boundary";
import { reportDesktopFailure } from "../../../shell/desktop-pages";
import type { DesktopHomeProps } from "./desktop-home";

const DesktopPart = lazy(() =>
  import("./desktop-home").then((module) => ({ default: module.DesktopGuestHome })),
);

/** The hero's 392 px, held while the chunk loads. */
const HOLDING = (
  <div aria-busy="true" data-desktop-holding="">
    <div className="h-98" />
  </div>
);

export function LazyDesktopHome({
  fallback,
  ...props
}: DesktopHomeProps & {
  /** The phone's guest Home, shown if the chunk can't load. */
  fallback: React.ReactNode;
}) {
  return (
    <LazyBoundary fallback={fallback} holding={HOLDING} onFail={reportDesktopFailure}>
      <DesktopPart {...props} />
    </LazyBoundary>
  );
}
