"use client";

// The signed-in Home on desktop (F97: the owner's board "Desktop · Home · Next up: outbid", from 1024 px wide): the
// greeting, Next up's one wide card (the page's one strong button), "Starting soon" three across, "Start a business"
// (two kits and the signed-in vote card), "They tapped last". The top bar and the footer band are the shell's desktop
// chrome (F94). Its own chunk (desktop-signed-in-lazy.tsx): a phone or a guest never loads it. The phone signed-in
// Home's reads, passed down by HomeScreen; its rules and copy; F93's grid and cards. No Your drops and no Get started:
// the board has neither (plan D10). No new read.
import { useT } from "@drop/i18n";
import type { ReactNode } from "react";
import type { DropList } from "../drop-list";
import { useGreeting } from "../greeting";
import type { HomeKits } from "../guest-home";
import { useMe, type HomeDeps } from "../home-data";
import { NextUp } from "../next-up/next-up";
import styles from "./desktop.module.css";
import { DesktopDrops, DesktopKits, DesktopWinners } from "./desktop-sections";
import { GreetingSkeleton, GreetingSubSkeleton, WideCardSkeleton } from "./home-skeletons";
import { WideNextUpCard } from "./next-up-wide";

export type DesktopSignedInProps = {
  /** Products only (kinds.ts): Starting soon. */
  live: DropList;
  upcoming: DropList;
  /** The kits, for "Start a business". */
  kits: HomeKits;
  /** Every drop, kits included: Next up and the greeting (the phone's, F83 plan D8). */
  every: HomeKits;
  joinedPending: boolean;
  deps: HomeDeps;
  /** HomeScreen's status line and offline banner, at the top of the page. */
  notice: ReactNode;
};

/** "Good evening, Selam_42" at 40/48 and its line (the phone's rules: `useGreeting`). */
function DesktopGreeting({ live, deps }: { live: DropList; deps: HomeDeps }) {
  const greeting = useGreeting(live, deps);
  // The same read as the greeting's (one query): a failed `/me` leaves no greeting to wait for (backlog F97 Q2).
  const meFailed = useMe(deps).isError;
  if (greeting === null) {
    // Its skeleton while `/me` answers (F98: the page's first paint drew the same), so Next up doesn't jump down.
    return meFailed ? null : <GreetingSkeleton />;
  }
  return (
    <div className={styles.greet}>
      <p className={styles.greetTitle}>{greeting.title}</p>
      {greeting.sub ? (
        <p className={styles.greetSub}>{greeting.sub}</p>
      ) : greeting.subPending ? (
        <GreetingSubSkeleton />
      ) : null}
    </div>
  );
}

export function DesktopSignedInHome({
  live,
  upcoming,
  kits,
  every,
  joinedPending,
  deps,
  notice,
}: DesktopSignedInProps) {
  const common = useT("common");
  return (
    <div data-desktop-home="signed-in" className={`${styles.page} ${styles.signedIn}`}>
      <main className={styles.wrap}>
        <h1 className="sr-only">{common("navHome")}</h1>
        {notice}
        <DesktopGreeting live={every.live} deps={deps} />
        <NextUp
          live={every.live}
          upcoming={every.upcoming}
          joinedPending={joinedPending}
          deps={deps}
          Card={WideNextUpCard}
          className=""
          placeholder={<WideCardSkeleton />}
        />
        <DesktopDrops
          live={live}
          upcoming={upcoming}
          kits={kits}
          guest={false}
          joinedPending={joinedPending}
        />
        <DesktopKits kits={kits} deps={deps} guest={false} />
        <DesktopWinners {...deps} />
      </main>
    </div>
  );
}
