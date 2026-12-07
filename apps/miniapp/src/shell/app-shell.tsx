"use client";

import { useT } from "@drop/i18n";
import { AppHeader, BOTTOM_NAV_SPACE, BottomNav, ToastHost, type NavTab } from "@drop/ui/kit";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, type ReactNode } from "react";
import { SignInHost } from "../features/auth/sign-in-host";
import { isBalanceLow, useCheapestOpenFee } from "../features/drops/cheapest-fee";
import { useSettledSession } from "../lib/use-settled-session";
import { useDevicePrefs } from "../state/device-prefs";
import { useToasts } from "../state/toasts";
import { ShellLink } from "./shell-link";
import { useLiveDropKnown, useShellAccount, type ShellDeps } from "./use-shell-data";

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
 * The app shell (F24b, F21c's slot): on the four tab routes the AppHeader on top and the BottomNav stuck to the
 * bottom (F88's Flat bar), on the paper page, padded so nothing hides under the nav; on every other route nothing
 * (each screen places its own BackBar). The bell and the WalletChip only with a session (signed out: the wordmark or
 * title alone). The toasts on every route. One tree on every route (only the chrome and the classes change), so
 * crossing between a tab and another route doesn't remount the page or the toasts. Each chrome part sits in a
 * `[data-shell]` box, which `checkScreen()`'s best-practice axe pass reads on V1 routes too.
 */
export function AppShell({ children, ...deps }: { children: ReactNode } & ShellDeps) {
  const tab = tabFor(usePathname());
  // V3's guest Home (F77 plan D6): Home draws its own guest header (home/guest-header.tsx, so no other page loads it),
  // once the session has settled as anonymous (no flash while it starts).
  const { settled, signedIn } = useSettledSession(deps.session);
  const guestHome = tab === "home" && settled && !signedIn;
  // The Drops tab draws its own header (F92 plan D1: the owner's Version B, 64 px with the LIVE pill, scrolling away).
  const ownHeader = guestHome || tab === "drops";
  // The BottomNav on every tab route, signed in or not, from the first paint (F84, the owner, 5 Dec 2026: overrides the
  // V3 board and D6's nav half).
  const nav = tab !== null;
  // The device's saved preferences, read once after mount: the exported HTML and the first render have the defaults.
  useEffect(() => useDevicePrefs.getState().hydrate(), []);
  return (
    <ShellTitle.Provider value={tab !== null && tab !== "home" && tab !== "drops"}>
      <div className={tab ? "min-h-dvh bg-paper" : undefined}>
        {tab && !ownHeader ? <ShellHeader tab={tab} deps={deps} /> : null}
        <div data-shell-page="" className={nav ? BOTTOM_NAV_SPACE : undefined}>
          {children}
        </div>
        {nav ? <ShellNav tab={tab} /> : null}
      </div>
      <ShellToasts />
      <SignInHost />
    </ShellTitle.Provider>
  );
}

/**
 * The BottomNav (F88: board D, the Flat bar), with the live dot on Drops when the live list the app already holds has
 * a drop live. Its own component, so the dot coming or going re-renders the nav alone, not the page.
 */
function ShellNav({ tab }: { tab: NavTab }) {
  const live = useLiveDropKnown();
  return (
    <div data-shell="nav">
      <BottomNav active={tab} live={live} Link={ShellLink} />
    </div>
  );
}

/** The toasts, subscribed here alone: a toast coming or going re-renders this host, not the header or the page. */
function ShellToasts() {
  const toasts = useToasts((state) => state.toasts);
  const dismiss = useToasts((state) => state.dismiss);
  return <ToastHost toasts={toasts} onDismiss={dismiss} />;
}

function ShellHeader({ tab, deps }: { tab: NavTab; deps: ShellDeps }) {
  const t = useT("common");
  const { signedIn, balanceSantim, unread } = useShellAccount(deps);
  // Amber when the balance can't cover the cheapest open drop the app has loaded (the owner, 27 Nov 2026).
  const cheapest = useCheapestOpenFee(deps);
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
        // Not while the balance is hidden: amber would hint at it.
        balanceLow={signedIn && !hideBalance && isBalanceLow(balanceSantim, cheapest)}
        Link={ShellLink}
      />
    </div>
  );
}
