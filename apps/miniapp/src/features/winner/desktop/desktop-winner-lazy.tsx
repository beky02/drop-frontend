"use client";

// The desktop Winner page's chunk (F103; F100's way): loaded only at 1024 px and wider (WinnerScreen mounts it by
// `useDesktopLayout`, inside the one lazy boundary with the phone page as its fallback), so no route's first load carries
// the desktop page (the 300 kB gate).
import { lazy, type ComponentProps } from "react";

const DesktopWinner = lazy(() =>
  import("./desktop-winner").then((module) => ({ default: module.DesktopWinner })),
);

export function LazyDesktopWinner(props: ComponentProps<typeof DesktopWinner>) {
  return <DesktopWinner {...props} />;
}
