"use client";

// The drop and business-kit page on desktop (F95: the owner's boards "Drop detail", "· guest", "· live" and "Business
// kit detail", 1440 px; from 1024 px), in the shell's desktop chrome (the top bar above, the footer under it). The
// breadcrumb; the content on the left (the gallery, In the kit, About the prize, How to win and Fair play); the sticky
// decision panel on the right; Coming up next under both. The data, the join and its key, the sheets and the socket are
// Detail's (drop-detail.tsx, plan D1): this body gets the same values the phone body gets, and reads only the shared
// upcoming list (cached) for Coming up next.
import { dropsQuery, type ApiClient, type Schemas } from "@drop/api";
import { WithMessages, useT } from "@drop/i18n";
import { messages as dropCard } from "@drop/i18n/messages/dropCard";
import { messages as dropMore } from "@drop/i18n/messages/dropMore";
import { messages as drops } from "@drop/i18n/messages/drops";
import { messages as home } from "@drop/i18n/messages/home";
import { messages as share } from "@drop/i18n/messages/share";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { memo } from "react";
import { LiveSlotsProvider } from "../../drops/live-slots";
import { WeekTile } from "../../drops/week-tile";
import { AboutCard, HowCard, KitCard } from "./content";
import { Gallery } from "./gallery";
import { Panel, type PanelProps } from "./panel";
import styles from "./desktop.module.css";

/** The chunk's own copy: the lower blocks', the share menu's, and the lines F94's tile and the panel borrow. */
const COPY = { dropMore, share, drops, dropCard, home };

/** Coming up next shows at most this many tiles (4 across from 1200 px, 3 below: plan D12). */
const NEXT = 4;

export function DesktopDetail(props: PanelProps & { api: ApiClient }) {
  return (
    <WithMessages add={COPY}>
      <Body {...props} />
    </WithMessages>
  );
}

function Body({ api, ...panel }: PanelProps & { api: ApiClient }) {
  const common = useT("common");
  const { drop, live, signedIn } = panel;
  return (
    <main data-desktop-detail="" className={styles.page}>
      <div className={styles.wrap}>
        <p className={styles.crumb}>
          <Link href="/drops/" className={`${styles.crumbLink} focus-ring`}>
            {common("navDrops")}
          </Link>{" "}
          <span aria-hidden="true">›</span> {drop.product.name}
        </p>
        <div className={styles.columns}>
          <div className={styles.main}>
            <Gallery drop={drop} live={live} signedIn={signedIn} />
            <Blocks drop={drop} />
          </div>
          <Panel {...panel} />
        </div>
        <ComingUpNext drop={drop} api={api} />
      </div>
    </main>
  );
}

/** The left column's cards: nothing on the clock, so Detail's 1 s tick doesn't re-render them. */
const Blocks = memo(function Blocks({ drop }: { drop: Schemas["DropDetail"] }) {
  return (
    <>
      {drop.product.kind === "KIT" ? <KitCard drop={drop} /> : null}
      <AboutCard drop={drop} />
      <HowCard drop={drop} />
    </>
  );
});

/** Coming up next: F94's week tiles for the shared list's next scheduled drops other than this one (no bell). */
const ComingUpNext = memo(function ComingUpNext({
  drop,
  api,
}: {
  drop: Schemas["DropDetail"];
  api: ApiClient;
}) {
  const t = useT("dropMore");
  // The cached list when it is fresh; one read on a cold open, after the drop's own read (this chunk mounts below it).
  const upcoming = useQuery(dropsQuery(api, "upcoming"));
  const next = (upcoming.data?.items ?? [])
    .filter((other) => other.id !== drop.id && other.status === "SCHEDULED")
    .sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt))
    .slice(0, NEXT);
  if (next.length === 0) return null;
  return (
    <section aria-labelledby="next-title" className={styles.next} data-testid="next">
      <div className={styles.head}>
        <h2 id="next-title" className={styles.h2}>
          {t("nextTitle")}
        </h2>
        <Link href="/drops/" className={`${styles.textLink} ${styles.seeAll} focus-ring`}>
          {t("seeAll")} ›
        </Link>
      </div>
      {/* F94's tiles read the screen's live slots (for the server's minute); none of them follows its drop. */}
      <LiveSlotsProvider>
        <ul className={styles.tiles}>
          {next.map((other) => (
            <li key={other.id} className={styles.tile}>
              <WeekTile drop={other} lazy={false} />
            </li>
          ))}
        </ul>
      </LiveSlotsProvider>
    </section>
  );
});
