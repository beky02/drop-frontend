"use client";

// The desktop guest Home's chunk boundary (F93): loaded only for a guest at 1024 px and wider (HomeScreen), so the
// phone's first load carries this file alone (the 300 kB gate, AC8). While it loads: the top bar's height and the hero's
// place, blank on the paper. A chunk that fails (a dropped connection, an old deploy's chunk gone) shows the phone's
// guest Home instead, never Next's error page.
import { Component, lazy, Suspense, type ReactNode } from "react";
import type { DesktopHomeProps } from "./desktop-home";

const DesktopPart = lazy(() =>
  import("./desktop-home").then((module) => ({ default: module.DesktopGuestHome })),
);

class Fallback extends Component<
  { children: ReactNode; fallback: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  override render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/** The top bar's 76 px and the hero's 392 px, held while the chunk loads. */
function Holding() {
  return (
    <div aria-busy="true" data-desktop-holding="">
      <div className="h-19" />
      <div className="h-98" />
    </div>
  );
}

export function LazyDesktopHome({
  fallback,
  ...props
}: DesktopHomeProps & {
  /** The phone's guest Home, shown if the chunk can't load. */
  fallback: ReactNode;
}) {
  return (
    <Fallback fallback={fallback}>
      <Suspense fallback={<Holding />}>
        <DesktopPart {...props} />
      </Suspense>
    </Fallback>
  );
}
