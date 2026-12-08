"use client";

// Help's desktop chunk (F99 plan D1): loaded only at 1024 px and wider (HelpScreen mounts it through the help pages'
// switch, the phone page its fallback), so the route's first load carries none of it (the 300 kB gate).
import { lazy, type ComponentProps } from "react";

const DesktopHelp = lazy(() =>
  import("./desktop-help").then((module) => ({ default: module.DesktopHelp })),
);

export function LazyDesktopHelp(props: ComponentProps<typeof DesktopHelp>) {
  return <DesktopHelp {...props} />;
}
