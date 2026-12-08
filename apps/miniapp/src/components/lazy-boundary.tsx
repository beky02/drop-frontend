"use client";

// The app's one boundary around a lazy chunk (F94 plan D19; backlog F93 Q2 + F90 Q8): while the chunk loads, `holding`;
// if it fails to load (a dropped 3G connection, or a WebView holding a page from an earlier deploy whose chunk is gone),
// `fallback` in its place and `onFail` once, never Next's error page over the rest of the screen.
import { Component, Suspense, type ReactNode } from "react";

class Catch extends Component<
  { children: ReactNode; fallback: ReactNode; onFail?: () => void },
  { failed: boolean }
> {
  override state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  override componentDidCatch() {
    this.props.onFail?.();
  }

  override render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export function LazyBoundary({
  children,
  fallback = null,
  holding = null,
  onFail,
}: {
  children: ReactNode;
  /** In the chunk's place if it can't load (default: nothing). */
  fallback?: ReactNode;
  /** While it loads (default: nothing). */
  holding?: ReactNode;
  /** Told once when the chunk failed. */
  onFail?: () => void;
}) {
  return (
    <Catch fallback={fallback} onFail={onFail}>
      <Suspense fallback={holding}>{children}</Suspense>
    </Catch>
  );
}
