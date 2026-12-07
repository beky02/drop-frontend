"use client";

// The MIX page's lower blocks (kit, about, how to win, fair play, share, coming up next, help) in their own chunk, loaded
// as the page renders: they sit under the cost card, past the first screen at 360 × 800, so the route's first load (the
// 290 kB gate) carries only what shows first. A chunk that fails renders nothing and the page stays (LazyPart).
import { lazy, type ComponentProps } from "react";
import { LazyPart } from "../home/lazy-part";
import type { DetailMore as DetailMoreType } from "./detail-more";

const DetailMorePart = lazy(() =>
  import("./detail-more").then((module) => ({ default: module.DetailMore })),
);

/** The lower blocks once their chunk is in; nothing while it loads (they hold no place above anything). */
export function LazyDetailMore(props: ComponentProps<typeof DetailMoreType>) {
  return (
    <LazyPart>
      <DetailMorePart {...props} />
    </LazyPart>
  );
}
