"use client";

// The desktop drop page's chunk (F95 plan D2): loaded only at 1024 px and wider (Detail mounts it by
// `useDesktopLayout`, inside the one lazy boundary with the phone page as its fallback), so no route's first load
// carries the desktop layout, its copy or its stylesheet (the 300 kB gate).
import { lazy, type ComponentProps } from "react";

const DesktopDetail = lazy(() =>
  import("./desktop-detail").then((module) => ({ default: module.DesktopDetail })),
);

export function LazyDesktopDetail(props: ComponentProps<typeof DesktopDetail>) {
  return <DesktopDetail {...props} />;
}
