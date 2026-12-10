"use client";

// The desktop My drops page's chunk (F104; F100's way): loaded only at 1024 px and wider (MyDropsScreen mounts it by
// `useDesktopLayout`, inside the one lazy boundary with the phone page as its fallback), so no route's first load carries
// the desktop page (the 300 kB gate).
import { lazy, type ComponentProps } from "react";

const DesktopMyDrops = lazy(() =>
  import("./desktop-my-drops").then((module) => ({ default: module.DesktopMyDrops })),
);

export function LazyDesktopMyDrops(props: ComponentProps<typeof DesktopMyDrops>) {
  return <DesktopMyDrops {...props} />;
}
