"use client";

// "Start a business" (F83) in its own chunk, loaded as Home renders: it sits under "Live & coming up", past the first
// screen at 360 × 800, so the route's first load (the 290 kB gate) carries only what shows first. A chunk that fails
// renders nothing and Home stays (LazyPart).
import { lazy } from "react";
import { LazyPart } from "./lazy-part";
import type { KitsRow as KitsRowType } from "./kits-row";

const KitsRowPart = lazy(() =>
  import("./kits-row").then((module) => ({ default: module.KitsRow })),
);

/** The kits row once its chunk is in; nothing while it loads (it holds no place above anything). */
export function LazyKitsRow(props: Parameters<typeof KitsRowType>[0]) {
  return (
    <LazyPart>
      <KitsRowPart {...props} />
    </LazyPart>
  );
}
