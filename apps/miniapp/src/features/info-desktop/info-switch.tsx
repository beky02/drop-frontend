"use client";

// The three help pages' layout switch (F99 plan D1: How it works, Fairness, Help & support), in each route's first load,
// so it stays tiny. From 1024 px the page's desktop chunk (loaded only there, its phone page the fallback if it can't
// load); below, the phone page as it was, hidden from 1024 px until the width is known so a wide window never flashes
// it (the drops page's way, F94 plan D7).
import type { ReactNode } from "react";
import { LazyBoundary } from "../../components/lazy-boundary";
import { reportDesktopFailure, useDesktopFailed } from "../../shell/desktop-pages";
import { useDesktopLayout } from "../../shell/use-desktop";

/** The desktop page's room from 1024 px while its chunk loads (and before the width is known). */
const DESKTOP_HOLD = <div aria-hidden="true" className="hidden min-h-dvh lg:block" />;

export function InfoSwitch({
  phone,
  desktop,
}: {
  /** The phone page; `hidden`: hidden from 1024 px (CSS), where the desktop page takes its place. */
  phone: (hidden: boolean) => ReactNode;
  /** The desktop page (a lazy component). */
  desktop: ReactNode;
}) {
  const failed = useDesktopFailed();
  const wide = useDesktopLayout();
  return wide ? (
    <LazyBoundary fallback={phone(false)} holding={DESKTOP_HOLD} onFail={reportDesktopFailure}>
      {desktop}
    </LazyBoundary>
  ) : (
    <>
      {phone(!failed)}
      {failed ? null : DESKTOP_HOLD}
    </>
  );
}
