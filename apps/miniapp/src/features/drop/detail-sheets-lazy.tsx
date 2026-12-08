"use client";

// Detail's bid prices and share sheets in their own chunk (F90, the 290 kB gate): mounted closed with the page, so the
// chunk comes in right after the first screen; a `?sheet=` link opens it once it is in. The buttons that open them
// (the stage's Share, the cost card's See prices) show only once the chunk is in (`useSheetsReady`), so a chunk that
// never comes (a 3G drop, a WebView holding an earlier deploy) leaves no button that does nothing (review Q1); the
// chunk itself renders nothing then and the page stays (LazyBoundary, F90 Q8).
import { lazy, useSyncExternalStore, type ComponentProps } from "react";
import { LazyBoundary } from "../../components/lazy-boundary";
import type { PricesSheetPart, ShareSheetPart } from "./detail-sheets";

let ready = false;
const listeners = new Set<() => void>();
let loading: ReturnType<typeof loadOnce> | null = null;
const loadOnce = () =>
  import("./detail-sheets").then((module) => {
    ready = true;
    for (const listener of listeners) listener();
    return module;
  });
/** The chunk, asked for once a visit: a second try if the first fails (one 3G drop). */
const load = () => (loading ??= loadOnce().catch(loadOnce));

const Prices = lazy(() => load().then((module) => ({ default: module.PricesSheetPart })));
const Share = lazy(() => load().then((module) => ({ default: module.ShareSheetPart })));

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
/** Whether the sheets' chunk is in: until then, and for good if it never comes, nothing offers to open them. */
export function useSheetsReady(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => ready,
    () => false,
  );
}

export function LazyPricesSheet(props: ComponentProps<typeof PricesSheetPart>) {
  return (
    <LazyBoundary>
      <Prices {...props} />
    </LazyBoundary>
  );
}

export function LazyShareSheet(props: ComponentProps<typeof ShareSheetPart>) {
  return (
    <LazyBoundary>
      <Share {...props} />
    </LazyBoundary>
  );
}
