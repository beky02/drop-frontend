"use client";

// The desktop chrome's chunk boundary (F94 plan D1): the shell's first load carries this file alone; the bar and the
// footer come in one chunk, only on a desktop page at 1024 px and wider. While it loads, the bar's 76 px stay blank on
// the page (nothing jumps when it lands). A chunk that fails turns the desktop chrome off for the visit (D19): the
// shell gives the page its column and BottomNav back, so nobody is left without navigation.
import { lazy } from "react";
import { LazyBoundary } from "../../components/lazy-boundary";
import { reportDesktopFailure } from "../desktop-pages";
import type { ShellDeps } from "../use-shell-data";

const Bar = lazy(() =>
  import("./desktop-chrome").then((module) => ({ default: module.DesktopBar })),
);
const Footer = lazy(() =>
  import("./desktop-chrome").then((module) => ({ default: module.DesktopFooter })),
);

/** The bar's height, held while the chunk loads (and in the exported HTML, from 1024 px). */
export const BAR_HOLD = "h-19";

export function LazyDesktopBar(props: { deps: ShellDeps; lined: boolean }) {
  return (
    <LazyBoundary holding={<div className={BAR_HOLD} />} onFail={reportDesktopFailure}>
      <Bar {...props} />
    </LazyBoundary>
  );
}

export function LazyDesktopFooter() {
  return (
    <LazyBoundary onFail={reportDesktopFailure}>
      <Footer />
    </LazyBoundary>
  );
}
