"use client";

// How it works' desktop chunk (F99 plan D1): loaded only at 1024 px and wider (HowScreen mounts it through the help
// pages' switch, the phone page its fallback), so the route's first load carries none of the desktop layout, its copy
// or its stylesheet (the 300 kB gate).
import { lazy, type ComponentProps } from "react";

const DesktopHow = lazy(() =>
  import("./desktop-how").then((module) => ({ default: module.DesktopHow })),
);

export function LazyDesktopHow(props: ComponentProps<typeof DesktopHow>) {
  return <DesktopHow {...props} />;
}
