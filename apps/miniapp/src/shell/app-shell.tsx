"use client";

import { useLocale, useT } from "@drop/i18n";
import {
  AppHeader,
  BOTTOM_NAV_SPACE,
  BottomNav,
  ToastHost,
  type GuestHeader,
  type NavTab,
} from "@drop/ui/kit";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, type ReactNode } from "react";
import { isBalanceLow, useCheapestOpenFee } from "../features/drops/cheapest-fee";
import { signInHref } from "../features/home/sign-in-href";
import { useChangeLocale } from "../features/locale/use-change-locale";
import { useSettledSession } from "../lib/use-settled-session";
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
 * bottom, on the paper page, padded so nothing hides under the nav; on every other route nothing (each screen places
 * its own BackBar). The bell and the WalletChip only with a session (signed out: the wordmark or title alone). The toasts
 * on every route. One tree on every route (only the chrome and the classes change), so crossing between a tab and
 * another route doesn't remount the page or the toasts. Each chrome part sits in a `[data-shell]` box, which
 * `checkScreen()`'s best-practice axe pass reads on V1 routes too.
 */
export function AppShell({ children, ...deps }: { children: ReactNode } & ShellDeps) {
  const tab = tabFor(usePathname());
  // V3's guest Home (F77 plan D6): no bottom nav, once the session has settled as anonymous (no flash while it starts).
  const { settled, signedIn } = useSettledSession(deps.session);
  const guestHome = tab === "home" && settled && !signedIn;
  const nav = tab !== null && !guestHome;
  // The device's saved preferences, read once after mount: the exported HTML and the first render have the defaults.
  useEffect(() => useDevicePrefs.getState().hydrate(), []);
  return (
    <ShellTitle.Provider value={tab !== null && tab !== "home"}>
      <div className={tab ? "min-h-dvh bg-paper" : undefined}>
        {guestHome ? (
          <GuestShellHeader deps={deps} />
        ) : tab ? (
          <ShellHeader tab={tab} deps={deps} />
        ) : null}
        <div data-shell-page="" className={nav ? BOTTOM_NAV_SPACE : undefined}>
          {children}
        </div>
        {nav ? (
          <div data-shell="nav">
            <BottomNav active={tab} Link={ShellLink} />
          </div>
        ) : null}
      </div>
      <ShellToasts />
    </ShellTitle.Provider>
  );
}

/** The toasts, subscribed here alone: a toast coming or going re-renders this host, not the header or the page. */
function ShellToasts() {
  const toasts = useToasts((state) => state.toasts);
  const dismiss = useToasts((state) => state.dismiss);
  return <ToastHost toasts={toasts} onDismiss={dismiss} />;
}

/**
 * V3's guest header on Home (FRONTEND §2 item 1; F77): the logo, the language chip (to the other language; a guest's
 * choice stays on the device, use-change-locale.ts) and Sign in (A1, F79's sheet once it merges). Only on Home, whose
 * page loads the `home` lines it reads.
 */
function GuestShellHeader({ deps }: { deps: ShellDeps }) {
  const home = useT("home");
  const locale = useLocale();
  const { changeLocale } = useChangeLocale(deps);
  const other = locale === "am" ? "en" : "am";
  const guest: GuestHeader = {
    signInHref: signInHref(),
    signInLabel: home("signIn"),
    languageLabel: home("langL"),
    languageShort: home("langShort"),
    languageShortLang: other,
    onLanguage: () => changeLocale(other),
  };
  return (
    <div data-shell="header" className="sticky top-0 z-20">
      <AppHeader guest={guest} Link={ShellLink} />
    </div>
  );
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
