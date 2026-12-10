"use client";

import { useT } from "@drop/i18n";
import { AppHeader, BOTTOM_NAV_SPACE, BottomNav, ToastHost, type NavTab } from "@drop/ui/kit";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, type ReactNode } from "react";
import { SignInHost } from "../features/auth/sign-in-host";
import { useSettledSession } from "../lib/use-settled-session";
import { useDevicePrefs } from "../state/device-prefs";
import { useToasts } from "../state/toasts";
import { BarSkeleton } from "./desktop/bar-skeleton";
import { LazyDesktopBar, LazyDesktopFooter } from "./desktop/desktop-chrome-lazy";
import { hasDesktopChrome, useDesktopFailed } from "./desktop-pages";
import { ShellLink } from "./shell-link";
import { useDesktop } from "./use-desktop";
import { useAccountChrome, useLiveDropKnown, type ShellDeps } from "./use-shell-data";

/** The four tab screens (05-design-system §3): the only routes with the AppHeader and the BottomNav. */
const TABS: Readonly<Record<string, NavTab>> = {
  "/": "home",
  "/drops": "drops",
  "/winners": "winners",
  "/me": "me",
};

/**
 * From 600 px (`frame:`) every page is the phone layout in a 480 px column, its line at the edges on the backdrop
 * (globals.css), as tall as the screen (F93 plan D14). A desktop page (desktop-pages.ts) from 1024 px (`lg:`) is the
 * owner's desktop layout: no column there (`DESKTOP_CHROME`), no BottomNav. The column and the nav are CSS, so the
 * exported HTML is right at every width; only loading the desktop chunks waits for the width (`useDesktop`).
 */
export const COLUMN =
  "frame:mx-auto frame:min-h-dvh frame:max-w-[480px] frame:shadow-[0_0_0_1px_var(--c-line)]";
/**
 * From 1024 px a desktop page fills the window on paper (the boards' backdrop), its page box growing so a short page
 * keeps the footer at the window's foot (F94 review D6, taken by F95).
 */
export const DESKTOP_CHROME =
  "lg:max-w-none lg:shadow-none lg:flex lg:min-h-dvh lg:flex-col lg:bg-paper";

/**
 * Inner pages with the BottomNav but their own BackBar and no AppHeader (F103 plan D8: the Winner page, Winners
 * current, on paper as the boards draw it; F104: My drops, Me current, the owner's row 11; F105: Wallet and
 * Transactions, Me current, as the row-11 boards draw them).
 */
const NAV_ONLY: Readonly<Record<string, NavTab>> = {
  "/winner": "winners",
  "/me/drops": "me",
  "/me/wallet": "me",
  "/me/transactions": "me",
};

/** Drops, Winners and Me are titled; Home shows the DROP wordmark (F24 Scope). */
const TITLES = { drops: "navDrops", winners: "navWinners", me: "navMe" } as const;

/** The tab a path is, or `null`: the static export writes `/drops/`, so a trailing slash doesn't count. */
export function tabFor(pathname: string | null): NavTab | null {
  if (!pathname) return null;
  const path = pathname === "/" ? pathname : pathname.replace(/\/+$/, "");
  return TABS[path] ?? null;
}

/** The tab the BottomNav shows as current on this path: a tab route's own, or a nav-only page's (NAV_ONLY), else `null`. */
export function navTabFor(pathname: string | null): NavTab | null {
  if (!pathname) return null;
  return tabFor(pathname) ?? NAV_ONLY[pathname.replace(/\/+$/, "")] ?? null;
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
 * `[data-shell]` box, which `checkScreen()`'s best-practice axe pass reads on V1 routes too. On a desktop page from
 * 1024 px (desktop-pages.ts, F94): the desktop top bar above the page and the footer under it instead of the BottomNav.
 */
export function AppShell({ children, ...deps }: { children: ReactNode } & ShellDeps) {
  const pathname = usePathname();
  const tab = tabFor(pathname);
  // V3's guest Home (F77 plan D6): Home draws its own guest header (home/guest-header.tsx, so no other page loads it),
  // once the session has settled as anonymous (no flash while it starts).
  const session = useSettledSession(deps.session);
  const { settled, signedIn } = session;
  const guestHome = tab === "home" && settled && !signedIn;
  // The desktop chrome (F94 plan D1): the pages in the one list, from 1024 px: the top bar and the footer (the chrome's
  // lazy chunk, loaded only at that width), no column, no BottomNav. Off for the visit once a desktop chunk failed (D19).
  const chrome = hasDesktopChrome(pathname, session, useDesktopFailed());
  const desktop = useDesktop();
  const lined = tab !== "home" || signedIn;
  // The Drops tab draws its own header (F92 plan D1: the owner's Version B, 64 px with the LIVE pill, scrolling away).
  const ownHeader = guestHome || tab === "drops";
  // The BottomNav on every tab route, signed in or not, from the first paint (F84, the owner, 5 Dec 2026: overrides the
  // V3 board and D6's nav half).
  const navTab = navTabFor(pathname);
  const nav = navTab !== null;
  // The device's saved preferences, read once after mount: the exported HTML and the first render have the defaults.
  useEffect(() => useDevicePrefs.getState().hydrate(), []);
  return (
    <ShellTitle.Provider value={tab !== null && tab !== "home" && tab !== "drops"}>
      {/* The page's own background in the column: paper on the tab routes and the nav-only pages, white elsewhere (as
          below 600 px). */}
      <div
        className={`${navTab ? "min-h-dvh bg-paper" : "frame:bg-white"} ${COLUMN} ${chrome ? DESKTOP_CHROME : ""}`}
      >
        {/* On a desktop page from 1024 px the top bar replaces it (F97: the signed-in Home's). */}
        {tab && !ownHeader ? <ShellHeader tab={tab} deps={deps} desktopHidden={chrome} /> : null}
        {/* The desktop top bar (sticky in this column), or from 1024 px until the width is known the neutral bar (F98:
            the exported HTML draws it by CSS, before any JS). The guest Home's bar is clear until the page scrolls (F93);
            the others keep their hairline (F97). */}
        {chrome ? (
          desktop ? (
            <LazyDesktopBar deps={deps} lined={lined} />
          ) : (
            <BarSkeleton lined={lined} className="hidden lg:block" />
          )
        ) : null}
        {/* A desktop page has no BottomNav (its top bar carries the navigation): no room kept for it. */}
        <div
          data-shell-page=""
          className={
            [nav ? BOTTOM_NAV_SPACE : "", nav && chrome ? "lg:pb-0" : "", chrome ? "lg:flex-1" : ""]
              .filter(Boolean)
              .join(" ") || undefined
          }
        >
          {children}
        </div>
        {chrome && desktop ? <LazyDesktopFooter /> : null}
        {navTab ? <ShellNav tab={navTab} desktopHidden={chrome} /> : null}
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
function ShellNav({ tab, desktopHidden }: { tab: NavTab; desktopHidden: boolean }) {
  const live = useLiveDropKnown();
  return (
    // Hidden (not removed) on a desktop page, so a narrower window brings it back with no flash (F84).
    <div data-shell="nav" className={desktopHidden ? "lg:hidden" : undefined}>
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

function ShellHeader({
  tab,
  deps,
  desktopHidden,
}: {
  tab: NavTab;
  deps: ShellDeps;
  /** A desktop page: hidden from 1024 px (CSS), where the desktop top bar carries the account chrome. */
  desktopHidden: boolean;
}) {
  const t = useT("common");
  const { signedIn, balanceSantim, unread, hidden, low } = useAccountChrome(deps);
  return (
    // The box is the sticky one: the header sticks to the top of the page, not of this box.
    <div data-shell="header" className={`sticky top-0 z-20 ${desktopHidden ? "lg:hidden" : ""}`}>
      <AppHeader
        title={tab === "home" ? undefined : t(TITLES[tab])}
        bellHref={signedIn ? "/me/notifications/" : undefined}
        unread={unread}
        // Signed out: no chip. Signed in, balance not known yet: `null`, the masked chip.
        balanceSantim={signedIn ? (balanceSantim ?? null) : undefined}
        balanceHidden={hidden}
        balanceLow={low}
        Link={ShellLink}
      />
    </div>
  );
}
