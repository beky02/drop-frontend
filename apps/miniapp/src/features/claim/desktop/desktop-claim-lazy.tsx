"use client";

// The desktop claim pages' chunk (F109; F100's, F103's and F107's way): loaded only at 1024 px and wider (claim-route.tsx
// mounts it by `useDesktopLayout`, inside the one lazy boundary with the phone page as its fallback), so no route's first
// load carries the desktop pages (the 300 kB gate).
import { lazy, type ReactNode } from "react";
import type { ClaimScreenProps } from "../claim-route";
import type { ClaimPath } from "../claim-view";

/** What the desktop page draws: the page's screen, from what the gate read, or one of the gate's states in its frame. */
export type DesktopClaimContent = { screen: ClaimScreenProps } | { state: ReactNode };

export interface DesktopClaimProps {
  path: ClaimPath;
  content: DesktopClaimContent;
}

const DesktopClaim = lazy(() =>
  import("./desktop-claim").then((module) => ({ default: module.DesktopClaim })),
);

export function LazyDesktopClaim(props: DesktopClaimProps) {
  return <DesktopClaim {...props} />;
}
