"use client";

// The desktop guest Home's chunk boundary (F93): loaded only for a guest at 1024 px and wider (HomeScreen), so the
// phone's first load carries this file alone (the 300 kB gate, AC8). While it loads: the page's skeleton (F98), the
// same one the exported HTML draws from 1024 px (the shell holds the neutral bar). A chunk that fails (a dropped connection, an old deploy's chunk gone) shows
// the phone's guest Home instead, never Next's error page, and turns the shell's desktop chrome off for the visit so the
// phone page gets its column and BottomNav back (F94 plan D19).
import { lazy } from "react";
import { LazyBoundary } from "../../../components/lazy-boundary";
import { reportDesktopFailure } from "../../../shell/desktop-pages";
import { GuestHomeSkeleton } from "./home-skeletons";
import type { DesktopHomeProps } from "./desktop-home";

const DesktopPart = lazy(() =>
  import("./desktop-home").then((module) => ({ default: module.DesktopGuestHome })),
);

export function LazyDesktopHome({
  fallback,
  ...props
}: DesktopHomeProps & {
  /** The phone's guest Home, shown if the chunk can't load. */
  fallback: React.ReactNode;
}) {
  return (
    <LazyBoundary fallback={fallback} holding={<GuestHomeSkeleton />} onFail={reportDesktopFailure}>
      <DesktopPart {...props} />
    </LazyBoundary>
  );
}
