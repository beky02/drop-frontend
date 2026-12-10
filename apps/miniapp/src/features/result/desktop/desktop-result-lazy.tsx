"use client";

// The desktop result's chunk (F107; F100's way): loaded only at 1024 px and wider (ResultScreen mounts it by
// `useDesktopLayout`, inside the one lazy boundary with the phone page as its fallback), so no route's first load carries
// the desktop page (the 300 kB gate).
import { lazy, type ComponentProps } from "react";

const DesktopResult = lazy(() =>
  import("./desktop-result").then((module) => ({ default: module.DesktopResult })),
);

export function LazyDesktopResult(props: ComponentProps<typeof DesktopResult>) {
  return <DesktopResult {...props} />;
}
