"use client";

// The desktop Your account page's chunk (F104; F100's way): loaded only at 1024 px and wider (MeScreen mounts it by
// `useDesktopLayout`, inside the one lazy boundary with the phone page as its fallback), so no route's first load carries
// the desktop page (the 300 kB gate).
import { lazy, type ComponentProps } from "react";

const DesktopMe = lazy(() =>
  import("./desktop-me").then((module) => ({ default: module.DesktopMe })),
);

export function LazyDesktopMe(props: ComponentProps<typeof DesktopMe>) {
  return <DesktopMe {...props} />;
}
