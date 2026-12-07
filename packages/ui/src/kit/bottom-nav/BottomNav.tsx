"use client";

import { useT } from "@drop/i18n";
import { cx } from "../../cx";
import { DropIcon, HomeIcon, TrophyIcon, UserIcon } from "../icons";
import { PlainLink, type KitLink } from "../link";

export type NavTab = "home" | "drops" | "winners" | "me";

/**
 * The bottom padding a tab screen needs so its last row (and a focused control) never hides behind the nav: the bar
 * (its 64 px of tabs, the 12 px under them and the phone's safe area) and a 12 px gap over it.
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
  /** A drop is live, as the app already knows it: the blinking red dot on Drops. Unknown is `false` (never faked). */
  live?: boolean;
  Link?: KitLink;
};

/**
 * The bottom nav of the 4 tab screens, as the Final design's board "D · Flat bar" (the owner, 6 Dec 2026, F88): a white
 * bar the full width of the screen, stuck to its bottom (64 px of tabs, 12 px and the safe area under them), with a
 * 1 px line and a soft shadow on top. Home · Drops · Winners · Me, each an icon over its label, the whole 64 px tall.
 * The current tab is indigo at weight 700 (design-spec §2.3 keeps 800 for clock digits, prizes and V3 headlines; the
 * board draws 800) with a 34 × 3 px mint line at its top, and `aria-current="page"`; the others are muted-strong at 600
 * (the board's #8C8BA8 is 3.3:1 on white, under the 4.5:1 a label needs: F24a's token). With `live`, Drops' icon
 * carries a blinking red dot (still under reduced motion; decoration, so hidden from screen readers). Four equal slots,
 * so a long Amharic label never moves its neighbours. Give the page {@link BOTTOM_NAV_SPACE}.
 */
export function BottomNav({ active, hrefs, live = false, Link = PlainLink }: BottomNavProps) {
  const t = useT("common");
  return (
    <nav
      aria-label={t("navLabel")}
      className="fixed inset-x-0 bottom-0 z-10 bg-white pb-[calc(var(--s-5)+env(safe-area-inset-bottom))] shadow-[0_-1px_0_var(--c-line),0_-8px_24px_rgba(27,26,58,0.05)]"
    >
      <ul className="mx-auto grid h-bottomnav-h max-w-[420px] grid-cols-4 px-s-3">
        {ITEMS.map(({ id, Icon, label }) => {
          const current = id === active;
          return (
            <li key={id} className="flex">
              <Link
                href={hrefs?.[id] ?? HREFS[id]}
                aria-current={current ? "page" : undefined}
                className={cx(
                  "relative flex min-w-tap-min flex-1 flex-col items-center justify-center gap-s-1 text-center text-micro focus-ring",
                  current ? "font-bold text-indigo" : "font-semibold text-muted-strong",
                )}
              >
                {current ? (
                  <span
                    data-indicator=""
                    aria-hidden="true"
                    className="absolute inset-x-0 top-0 mx-auto h-0.75 w-8.5 rounded-b-xs bg-mint"
                  />
                ) : null}
                <span className="relative inline-flex">
                  <Icon className="size-5.5" />
                  {live && id === "drops" ? (
                    <span
                      data-live-dot=""
                      aria-hidden="true"
                      className="absolute -top-0.5 -right-0.75 size-2 rounded-pill bg-red ring-2 ring-white motion-safe:animate-live-blink"
                    />
                  ) : null}
                </span>
                <span>{t(label)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
