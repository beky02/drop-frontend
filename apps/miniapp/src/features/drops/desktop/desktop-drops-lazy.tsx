"use client";

// The desktop Drops page's chunk (F94 plan D7): loaded only at 1024 px and wider (DropsScreen mounts it by `useDesktop`,
// inside the one lazy boundary with the phone page as its fallback), so no route's first load carries the desktop layout
// or its stylesheet (the 300 kB gate).
import { lazy, type ComponentProps } from "react";

const DesktopDrops = lazy(() =>
  import("./desktop-drops").then((module) => ({ default: module.DesktopDrops })),
);

export function LazyDesktopDrops(props: ComponentProps<typeof DesktopDrops>) {
  return <DesktopDrops {...props} />;
}
