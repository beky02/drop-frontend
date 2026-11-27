"use client";

import { useT } from "@drop/i18n";
import { AppHeader, BOTTOM_NAV_SPACE, BottomNav, ToastHost, type NavTab } from "@drop/ui/kit";
import { usePathname } from "next/navigation";
import { createContext, useContext, type ReactNode } from "react";
import { useDevicePrefs } from "../state/device-prefs";
import { useToasts } from "../state/toasts";
import { ShellLink } from "./shell-link";
import { useShellAccount, type ShellDeps } from "./use-shell-data";

/** The four tab screens (05-design-system §3): the only routes with the AppHeader and the BottomNav. */
const TABS: Readonly<Record<string, NavTab>> = {
  "/": "home",
  "/drops": "drops",
  "/winners": "winners",
  "/me": "me",
};

/** Drops, Winners and Me are titled; Home shows the DROP wordmark (F24 Scope). */
const TITLES = { drops: "navDrops", winners: "navWinners", me: "navMe" } as const;

/** The tab a path is, or `null`: the static export writes `/drops/`, so a trailing slash doesn't count. */
export function tabFor(pathname: string | null): NavTab | null {
  if (!pathname) return null;
  const path = pathname === "/" ? pathname : pathname.replace(/\/+$/, "");
  return TABS[path] ?? null;
}

const ShellTitle = createContext(false);

/**
 * Whether the shell's AppHeader shows this page's title as its h1: then the page leaves its own out, so a page has one
 * h1 (F24b; a placeholder on Drops, Winners and Me).
 */
export function useShellTitle(): boolean {
  return useContext(ShellTitle);
}

/**
 * The app shell (F24b, F21c's slot): on the four tab routes the AppHeader on top and the floating BottomNav at the
 * bottom, the page padded so nothing hides under the nav; on every other route nothing (each screen places its own
 * BackBar). The bell and the WalletChip only with a session (signed out: the wordmark or title alone). The toasts on
 * every route. Each chrome part sits in a `[data-shell]` box, which `checkScreen()`'s best-practice axe pass reads on
 * V1 routes too.
 */
export function AppShell({ children, ...deps }: { children: ReactNode } & ShellDeps) {
  const tab = tabFor(usePathname());
  const toasts = useToasts((state) => state.toasts);
  const dismiss = useToasts((state) => state.dismiss);
  const host = <ToastHost toasts={toasts} onDismiss={dismiss} />;
  if (!tab) {
    return (
      <>
        {children}
        {host}
      </>
    );
  }
  return (
    <ShellTitle.Provider value={tab !== "home"}>
      <ShellHeader tab={tab} deps={deps} />
      <div className={BOTTOM_NAV_SPACE}>{children}</div>
      <div data-shell="nav">
        <BottomNav active={tab} Link={ShellLink} />
      </div>
      {host}
    </ShellTitle.Provider>
  );
}

function ShellHeader({ tab, deps }: { tab: NavTab; deps: ShellDeps }) {
  const t = useT("common");
  const { signedIn, balanceSantim, unread } = useShellAccount(deps);
  const hideBalance = useDevicePrefs((state) => state.hideBalance);
  return (
    // The box is the sticky one: the header sticks to the top of the page, not of this box.
    <div data-shell="header" className="sticky top-0 z-20">
      <AppHeader
        title={tab === "home" ? undefined : t(TITLES[tab])}
        bellHref={signedIn ? "/me/notifications/" : undefined}
        unread={unread}
        // Signed out: no chip. Signed in, balance not known yet: `null`, the masked chip.
        balanceSantim={signedIn ? (balanceSantim ?? null) : undefined}
        balanceHidden={hideBalance}
        Link={ShellLink}
      />
    </div>
  );
}
