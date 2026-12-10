"use client";

// The desktop live room's chunk (F106; F95's, F100's and F105's way): loaded only at 1024 px and wider (the room mounts
// it by `useDesktopLayout`, inside the one lazy boundary with the phone room as its fallback), so no route's first load
// carries the desktop room, its copy or its stylesheet (the 300 kB gate).
import { lazy, type ComponentProps } from "react";

const DesktopRoom = lazy(() =>
  import("./desktop-room").then((module) => ({ default: module.DesktopRoom })),
);

export function LazyDesktopRoom(props: ComponentProps<typeof DesktopRoom>) {
  return <DesktopRoom {...props} />;
}
