"use client";

// Home's lazy parts (F77: Get started, the guest's final card and footer) inside a boundary of their own: a chunk that
// fails to load (a 3G drop, or a WebView holding a page from an earlier deploy whose chunk is gone) renders nothing in
// its place, and the rest of Home stays, never Next's error page over the cards (review Q1). Nothing shows while it loads.
// The app's one lazy boundary (F94 plan D19).
import type { ReactNode } from "react";
import { LazyBoundary } from "../../components/lazy-boundary";

export function LazyPart({ children }: { children: ReactNode }) {
  return <LazyBoundary>{children}</LazyBoundary>;
}
