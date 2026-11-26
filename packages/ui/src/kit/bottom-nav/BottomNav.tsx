"use client";

import { useT } from "@drop/i18n";
import type { ComponentType, ReactNode } from "react";
import { cx } from "../../cx";
import { DropsIcon } from "../../icons";
import { HomeIcon, TrophyIcon, UserIcon } from "../icons";

/**
 * What a kit component passes to the app's link: `next/link` fits, so packages/ui never imports Next. Internal paths
 * only (`/…`), never built from data. The kit's chrome (AppHeader, WalletChip, BackBar, BottomNav, Button) shares it.
 */
export type KitLinkProps = {
  href: `/${string}`;
  className?: string;
  children: ReactNode;
  "aria-current"?: "page";
  "aria-label"?: string;
};

/** The app's link component (`next/link` in the mini-app). */
export type KitLink = ComponentType<KitLinkProps>;

/** The default link: a plain `<a>`. */
export function PlainLink({ children, ...props }: KitLinkProps) {
  return <a {...props}>{children}</a>;
}

export type NavTab = "home" | "drops" | "winners" | "me";

/**
 * The bottom padding a tab screen needs so its last row (and a focused control) never hides behind the nav: the
 * nav's 64 px and the phone's safe area.
 */
export const BOTTOM_NAV_SPACE = "pb-[calc(var(--bottomnav-h)+env(safe-area-inset-bottom))]";

const ITEMS = [
  { id: "home", Icon: HomeIcon, label: "navHome" },
  { id: "drops", Icon: DropsIcon, label: "navDrops" },
  { id: "winners", Icon: TrophyIcon, label: "navWinners" },
  { id: "me", Icon: UserIcon, label: "navMe" },
] as const;

/** The static export writes each page with a trailing slash. */
const HREFS: Record<NavTab, `/${string}`> = {
  home: "/",
  drops: "/drops/",
  winners: "/winners/",
  me: "/me/",
};

export type BottomNavProps = {
  /** The tab screen the user is on. */
  active: NavTab;
  /** Where each tab goes, when the app's routes differ from the defaults (`/`, `/drops/`, `/winners/`, `/me/`). */
  hrefs?: Partial<Record<NavTab, `/${string}`>>;
  Link?: KitLink;
};

/**
 * The bottom nav of the 4 tab screens (05-design-system §4): Home · Drops · Winners · Me, each an icon over its label.
 * The active tab is indigo with the mint dot (the owner, D1) and `aria-current="page"`; the others are text-3. Four
 * equal slots, so a long Amharic label never moves its neighbours. Fixed to the bottom above the safe area: give the
 * page {@link BOTTOM_NAV_SPACE}.
 */
export function BottomNav({ active, hrefs, Link = PlainLink }: BottomNavProps) {
  const t = useT("common");
  return (
    <nav
      aria-label={t("navLabel")}
      className="fixed inset-x-0 bottom-0 z-10 bg-white pb-[env(safe-area-inset-bottom)] shadow-sheet"
    >
      <ul className="mx-auto grid h-bottomnav-h max-w-md grid-cols-4 px-s-1">
        {ITEMS.map(({ id, Icon, label }) => {
          const current = id === active;
          return (
            <li key={id} className="flex">
              <Link
                href={hrefs?.[id] ?? HREFS[id]}
                aria-current={current ? "page" : undefined}
                className={cx(
                  "relative flex min-h-tap-min min-w-tap-min flex-1 flex-col items-center justify-center gap-s-1 rounded-md px-s-1 text-center text-caption focus-ring",
                  current ? "font-bold text-indigo" : "font-semibold text-text-3",
                )}
              >
                {current ? (
                  <span
                    data-indicator
                    aria-hidden="true"
                    className="absolute top-s-1 size-s-2 rounded-pill bg-mint"
                  />
                ) : null}
                <Icon />
                <span>{t(label)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
