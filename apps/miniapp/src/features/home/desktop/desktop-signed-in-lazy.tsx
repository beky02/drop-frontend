"use client";

// The signed-in desktop Home's chunk boundary (F97 plan D1): loaded only for a settled, signed-in player at 1024 px and
// wider (HomeScreen), so the phone's first load carries this file alone (the 300 kB gate, AC6), and a guest loads F93's
// chunk, never this one. While it loads: the greeting's and Next up's place, blank on the paper (the shell holds the top
// bar's). A chunk that fails shows the phone's signed-in Home instead, never Next's error page, and turns the shell's
// desktop chrome off for the visit so the phone page gets its column, header and BottomNav back (F94 plan D19).
import { lazy } from "react";
import { LazyBoundary } from "../../../components/lazy-boundary";
import { reportDesktopFailure } from "../../../shell/desktop-pages";
import type { DesktopSignedInProps } from "./desktop-signed-in";

const DesktopPart = lazy(() =>
  import("./desktop-signed-in").then((module) => ({ default: module.DesktopSignedInHome })),
);

/** The greeting and Next up's place, held while the chunk loads. */
const HOLDING = (
  <div aria-busy="true" data-desktop-holding="">
    <div className="h-98" />
  </div>
);

export function LazyDesktopSignedInHome({
  fallback,
  ...props
}: DesktopSignedInProps & {
  /** The phone's signed-in Home, shown if the chunk can't load. */
  fallback: React.ReactNode;
}) {
  return (
    <LazyBoundary fallback={fallback} holding={HOLDING} onFail={reportDesktopFailure}>
      <DesktopPart {...props} />
    </LazyBoundary>
  );
}
