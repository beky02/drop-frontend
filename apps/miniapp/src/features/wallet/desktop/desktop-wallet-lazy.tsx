"use client";

// The desktop Wallet page's chunk (F105; F100's and F103's way): loaded only at 1024 px and wider (WalletLayout mounts it
// by `useDesktopLayout`, inside the one lazy boundary with the phone page as its fallback), so no route's first load
// carries the desktop page (the 300 kB gate).
import { lazy, type ComponentProps } from "react";

const DesktopWallet = lazy(() =>
  import("./desktop-wallet").then((module) => ({ default: module.DesktopWallet })),
);

export function LazyDesktopWallet(props: ComponentProps<typeof DesktopWallet>) {
  return <DesktopWallet {...props} />;
}
