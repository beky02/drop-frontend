"use client";

import { useT } from "@drop/i18n";
import type { ComponentType, ReactNode } from "react";
import { cx } from "../cx";
import { DropsIcon, SettingsIcon, WalletIcon } from "../icons";

export type NavItem = "drops" | "wallet" | "settings";

/** What `BottomNav` passes to the app's link: `next/link` fits, so packages/ui never imports Next. */
export type NavLinkProps = {
  href: string;
  className?: string;
  children: ReactNode;
  "aria-current"?: "page";
};

type BottomNavProps = {
  /** The page the user is on; `null` on an inner page (nothing is current). */
  current: NavItem | null;
  /** Where each item goes — the app's routes. */
  hrefs: Record<NavItem, string>;
  /** The app's link component (`next/link` in the mini-app); a plain `<a>` by default. */
  Link?: ComponentType<NavLinkProps>;
};

const ITEMS = [
  { id: "drops", Icon: DropsIcon },
  { id: "wallet", Icon: WalletIcon },
  { id: "settings", Icon: SettingsIcon },
] as const;

function PlainLink({ children, ...props }: NavLinkProps) {
  return <a {...props}>{children}</a>;
}

/**
 * The floating bottom nav (design-spec §3, TDD §9): Drops · Wallet · Settings. The current page is the indigo pill
 * with its label (`aria-current="page"`); the others show their icon, named by their label. It floats over the page
 * (fixed, above the safe area): pad the page's bottom so nothing hides behind it.
 */
export function BottomNav({ current, hrefs, Link = PlainLink }: BottomNavProps) {
  const t = useT("common.nav");
  return (
    <nav className="fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-10 rounded-full bg-white p-1.5 shadow-sheet">
      <ul className="flex items-center justify-around gap-1">
        {ITEMS.map(({ id, Icon }) => {
          const active = id === current;
          return (
            <li key={id}>
              <Link
                href={hrefs[id]}
                aria-current={active ? "page" : undefined}
                className={cx(
                  "flex min-h-12 min-w-12 items-center justify-center gap-2 rounded-full",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo",
                  active ? "bg-indigo px-4 text-white" : "px-3 text-text-2",
                )}
              >
                <Icon />
                <span className={active ? "text-small font-bold" : "sr-only"}>{t(id)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
