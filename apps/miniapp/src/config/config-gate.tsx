import type { ReactNode } from "react";

/**
 * The app's config slot (F21c): F25 starts the `/config` query here and holds the app when `minAppBuild` is above
 * this build. For now it passes its children through.
 */
export function ConfigGate({ children }: { children: ReactNode }) {
  return children;
}
