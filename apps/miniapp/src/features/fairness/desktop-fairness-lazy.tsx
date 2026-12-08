"use client";

// Fairness's desktop chunk (F99 plan D1): loaded only at 1024 px and wider (FairnessScreen mounts it through the help
// pages' switch, the phone page its fallback), so the route's first load carries none of it (the 300 kB gate).
import { lazy, type ComponentProps } from "react";

const DesktopFairness = lazy(() =>
  import("./desktop-fairness").then((module) => ({ default: module.DesktopFairness })),
);

export function LazyDesktopFairness(props: ComponentProps<typeof DesktopFairness>) {
  return <DesktopFairness {...props} />;
}
