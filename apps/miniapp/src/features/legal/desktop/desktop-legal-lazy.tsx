"use client";

// Terms and Privacy's desktop chunk (F111, F99's way): loaded only at 1024 px and wider (LegalScreen mounts it through
// the help pages' switch, the phone page its fallback), so the routes' first load carries none of it.
import { lazy, type ComponentProps } from "react";

const DesktopLegal = lazy(() =>
  import("./desktop-legal").then((module) => ({ default: module.DesktopLegal })),
);

export function LazyDesktopLegal(props: ComponentProps<typeof DesktopLegal>) {
  return <DesktopLegal {...props} />;
}
