"use client";

import { useT } from "@drop/i18n";
import { cx } from "../../cx";
import { DropIcon, HomeIcon, TrophyIcon, UserIcon } from "../icons";
import { PlainLink, type KitLink } from "../link";

export type NavTab = "home" | "drops" | "winners" | "me";

/**
 * The bottom padding a tab screen needs so its last row (and a focused control) never hides behind the nav: the
 * nav's 64 px, its 12 px float above the bottom, a 12 px gap and the phone's safe area.
 */
export const BOTTOM_NAV_SPACE =
  "pb-[calc(var(--bottomnav-h)+var(--s-5)*2+env(safe-area-inset-bottom))]";

const ITEMS = [
  { id: "home", Icon: HomeIcon, label: "navHome" },
  { id: "drops", Icon: DropIcon, label: "navDrops" },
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
 * The bottom nav of the 4 tab screens (05-design-system §4, as V2Home, V2Drops, V2Winners and V2Me draw it): a white
 * pill floating 12 px off the sides and the bottom (above the safe area), Home · Drops · Winners · Me, each an icon
 * over its label. The active tab is an indigo tile with a white icon and label and the mint dot (the owner, D1;
 * design-match D1) above the icon, clear of it (F24b design-match D2), and `aria-current="page"`; the others are
 * text-3, with an empty space where the dot goes so all four icons sit level. Four equal slots, so a long Amharic label
 * never moves its neighbours. Give the page {@link BOTTOM_NAV_SPACE}.
 */
export function BottomNav({ active, hrefs, Link = PlainLink }: BottomNavProps) {
  const t = useT("common");
  return (
    <nav
      aria-label={t("navLabel")}
      className="fixed inset-x-s-5 bottom-[calc(var(--s-5)+env(safe-area-inset-bottom))] z-10 mx-auto max-w-[396px]"
    >
      <ul className="grid h-bottomnav-h grid-cols-4 items-center rounded-lg bg-white px-s-1 py-s-2 shadow-sheet">
        {ITEMS.map(({ id, Icon, label }) => {
          const current = id === active;
          return (
            <li key={id} className="flex">
              <Link
                href={hrefs?.[id] ?? HREFS[id]}
                aria-current={current ? "page" : undefined}
                className={cx(
                  "flex h-12.5 min-w-tap-min flex-1 flex-col items-center justify-center gap-0.5 rounded-v2-card px-s-1 text-center text-caption focus-ring",
                  current ? "bg-indigo font-bold text-white" : "font-semibold text-text-3",
                )}
              >
                {/* In the column, not over it: 6 + 2 + 20 + 2 + 18 = 48 px in the 50 px tile. */}
                <span
                  data-indicator={current ? "" : undefined}
                  aria-hidden="true"
                  className={cx("size-1.5 shrink-0 rounded-pill", current ? "bg-mint" : null)}
                />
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
