import type { ReactNode } from "react";

/**
 * The app shell's slot (F21c): F24 puts the AppHeader, the BottomNav and each page's BackBar here, around every page.
 * For now it passes its children through.
 */
export function AppShell({ children }: { children: ReactNode }) {
  return children;
}
