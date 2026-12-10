"use client";

// The desktop waiting room's chunk (F107; F100's way): loaded only at 1024 px and wider (WaitingRoom mounts it by
// `useDesktopLayout`, inside the one lazy boundary with the phone body as its fallback), so no route's first load carries
// the desktop page (the 300 kB gate).
import { lazy, type ComponentProps } from "react";

const DesktopWait = lazy(() =>
  import("./desktop-wait").then((module) => ({ default: module.DesktopWait })),
);

export function LazyDesktopWait(props: ComponentProps<typeof DesktopWait>) {
  return <DesktopWait {...props} />;
}
