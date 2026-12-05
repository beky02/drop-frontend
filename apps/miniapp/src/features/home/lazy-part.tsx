"use client";

// Home's lazy parts (F77: Get started, the guest's final card and footer) inside a boundary of their own: a chunk that
// fails to load (a 3G drop, or a WebView holding a page from an earlier deploy whose chunk is gone) renders nothing in
// its place, and the rest of Home stays, never Next's error page over the cards (review Q1). Nothing shows while it loads.
import { Component, Suspense, type ReactNode } from "react";

class Quiet extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  override render() {
    return this.state.failed ? null : this.props.children;
  }
}

export function LazyPart({ children }: { children: ReactNode }) {
  return (
    <Quiet>
      <Suspense fallback={null}>{children}</Suspense>
    </Quiet>
  );
}
