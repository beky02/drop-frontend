"use client";

// The guest Home on desktop (F93: the owner's board "4 · Home on desktop (guest, 1440 px)", from 1024 px wide): the top
// bar, then the hero with the Sign up block, "Live & coming up", "Start a business" with the vote, "They tapped last",
// the final card (centred, 760 px at most) and the footer band. Its own chunk (desktop-home-lazy.tsx), so a phone never
// loads it. The phone Home's reads, passed down by HomeScreen; its copy; its parts in a wider grid.
import { useT } from "@drop/i18n";
import type { ReactNode } from "react";
import type { DropList } from "../drop-list";
import { FinalCard } from "../final-card";
import type { HomeKits } from "../guest-home";
import type { HomeDeps } from "../home-data";
import { HomeFooter } from "../home-footer";
import styles from "./desktop.module.css";
import { DesktopHero } from "./desktop-hero";
import { DesktopDrops, DesktopKits, DesktopWinners } from "./desktop-sections";
import { DesktopTopBar } from "./top-bar";

export type DesktopHomeProps = {
  live: DropList;
  upcoming: DropList;
  kits: HomeKits;
  deps: HomeDeps;
  /** HomeScreen's status line and offline banner, at the top of the page. */
  notice: ReactNode;
};

export function DesktopGuestHome({ live, upcoming, kits, deps, notice }: DesktopHomeProps) {
  const common = useT("common");
  return (
    <div data-desktop-home="" className={styles.page}>
      <DesktopTopBar deps={deps} />
      <main className={styles.wrap}>
        <h1 className="sr-only">{common("navHome")}</h1>
        {notice}
        <DesktopHero live={live} upcoming={upcoming} kits={kits} deps={deps} />
        <DesktopDrops live={live} upcoming={upcoming} kits={kits} />
        <DesktopKits kits={kits} deps={deps} />
        <DesktopWinners {...deps} />
        <div className={styles.final}>
          <FinalCard live={live.data?.items} />
        </div>
      </main>
      {/* Outside <main>, so it is the page's contentinfo landmark. */}
      <div className={styles.footer}>
        <div className={styles.wrap}>
          <HomeFooter />
        </div>
      </div>
    </div>
  );
}
