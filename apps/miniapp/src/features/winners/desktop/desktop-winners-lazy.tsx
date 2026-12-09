"use client";

// The desktop Winners page's chunk (F100 plan D1; F94 plan D7's way): loaded only at 1024 px and wider (WinnersScreen
// mounts it by `useDesktopLayout`, inside the one lazy boundary with the phone page as its fallback), so no route's first
// load carries the desktop page (the 300 kB gate; its stylesheet is merged into the shared skeleton CSS by Turbopack's
// CSS chunking: F100 report, Gaps).
import { lazy, type ComponentProps } from "react";

const DesktopWinners = lazy(() =>
  import("./desktop-winners").then((module) => ({ default: module.DesktopWinners })),
);

export function LazyDesktopWinners(props: ComponentProps<typeof DesktopWinners>) {
  return <DesktopWinners {...props} />;
}
