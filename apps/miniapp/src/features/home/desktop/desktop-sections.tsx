"use client";

// The desktop Home's sections (F93: the owner's board; F97: the signed-in board), three equal columns 24 px apart, from
// the phone Home's own reads and parts:
// - "Live & coming up" (a guest) or "Starting soon" (signed in) with "See all N drops ›" (every drop still to play, kits
//   counted, as the phone's button): the first three drops, live first, each the phone's short card at the board's
//   160 px stage, its button soft (the page's strong one is the hero's or Next up's); a guest's with no clock;
// - "Start a business" with its sub-line and See all: two big kit cards and the vote card in the third column (three
//   kits when there's no poll), then, for a guest, "Coming next…" (the signed-in board leaves it out);
// - "They tapped last" with See all: three winner cards (the "Delivered" pill only, the mask under rule 9).
// The states the board doesn't draw are the phone's, in the grid (plan D9). No new read.
import { toProblem, type Schemas } from "@drop/api";
import { useT } from "@drop/i18n";
import { States } from "@drop/ui";
import { EmptyState, Skeleton } from "@drop/ui/kit";
import { useId, type ReactNode } from "react";
import { GenericError } from "../../../components/generic-error";
import { api as appApi } from "../../../lib/api";
import { ShellLink } from "../../../shell/shell-link";
import { merged } from "../../drops/drops-filter";
import { stillToPlay } from "../../drops/ended-statuses";
import { listSettled } from "../../drops/live-clock";
import { countedToo, HOME_CARDS, type DropList } from "../drop-list";
import type { HomeKits } from "../guest-home";
import { HomeCard } from "../home-card";
import { useWinners, type HomeDeps } from "../home-data";
import { KitCard } from "../kit-card";
import { kitsToShow, SubLine } from "../kits-row";
import { useSlow } from "../use-slow";
import { useCurrentPoll } from "../vote/use-vote";
import { VoteSection } from "../vote/vote-section";
import { WinnerCard } from "../winner-card";
import { FirstWinners } from "../winners-strip";
import styles from "./desktop.module.css";

/** The winners shown: one row of three (the board). */
export const DESKTOP_WINNERS = 3;

/** A section's title row: the 30/38 heading and its "See all ›" link, described by the heading. */
function Head({
  id,
  title,
  seeAll,
}: {
  id: string;
  title: string;
  seeAll?: { href: `/${string}`; label: string };
}) {
  return (
    <div className={styles.head}>
      <h2 id={id} className={styles.title}>
        {title}
      </h2>
      {seeAll ? (
        <ShellLink
          href={seeAll.href}
          aria-describedby={id}
          className={`${styles.seeAll} rounded-xs focus-ring`}
        >
          {seeAll.label}
          <span aria-hidden="true">&nbsp;›</span>
        </ShellLink>
      ) : null}
    </div>
  );
}

/** The three-column row, each item in a cell that stretches its card. */
function Grid({ children, top = false }: { children: ReactNode; top?: boolean }) {
  return <ul className={`${styles.grid} ${top ? styles.gridTop : ""}`}>{children}</ul>;
}

function Cell({ children }: { children: ReactNode }) {
  return <li className={`${styles.cell} empty:hidden`}>{children}</li>;
}

export function DesktopDrops({
  live,
  upcoming,
  kits,
  guest = true,
  joinedPending = false,
}: {
  live: DropList;
  upcoming: DropList;
  kits: HomeKits;
  /** Signed in (F97): "Starting soon", the cards following their drops; a guest's "Live & coming up", no clock. */
  guest?: boolean;
  /** "Joined" still unknown for a signed-in player: the cards wait (no Join on a drop the player is in). */
  joinedPending?: boolean;
}) {
  const t = useT("home");
  const drops = useT("drops");
  const states = useT("states");
  const id = useId();
  const pending = live.isPending || upcoming.isPending || joinedPending;
  const slow = useSlow(pending && !live.isError && !upcoming.isError);
  // A failed refetch keeps the loaded list (the offline banner says why): the G-state only without a list.
  const failed =
    live.isError && live.data === undefined
      ? live
      : upcoming.isError && upcoming.data === undefined
        ? upcoming
        : null;
  if (failed) {
    const retry = () => {
      void live.refetch();
      void upcoming.refetch();
    };
    const busy = live.isFetching || upcoming.isFetching;
    return (
      <div className={`${styles.section} ${styles.wide}`}>
        {toProblem(failed.error).code === "NETWORK" ? (
          <States state="offline" onRetry={retry} retryBusy={busy} />
        ) : (
          <GenericError onRetry={retry} busy={busy} />
        )}
      </div>
    );
  }
  if (pending) {
    return (
      <div className={styles.section} aria-busy="true">
        {slow ? (
          <p className="text-center text-body-s text-text-3">{states("loadingSlow")}</p>
        ) : null}
        <Grid>
          {[0, 1, 2].map((n) => (
            <Cell key={n}>
              <Skeleton variant="card" />
            </Cell>
          ))}
        </Grid>
      </div>
    );
  }
  const liveDrops = live.data!.items.filter(stillToPlay);
  const soonDrops = upcoming.data!.items.filter(stillToPlay);
  if (liveDrops.length === 0 && soonDrops.length === 0) {
    // Only kits on sale (their row shows them): no "nothing to play" line above it.
    if (countedToo(kits) > 0) return null;
    return (
      <div className={`${styles.section} ${styles.wide}`}>
        <EmptyState title={drops("endTitle")} body={drops("endSub")} />
      </div>
    );
  }
  // Each drop once, the live copy winning (the phone's rule).
  const all = merged(liveDrops, soonDrops);
  const liveSettled = listSettled(live);
  const soonSettled = listSettled(upcoming);
  return (
    <section aria-labelledby={id} className={styles.section}>
      <Head
        id={id}
        title={t(guest ? "liveUp" : "soon")}
        seeAll={{
          href: "/drops/",
          label: t("allDrops", { count: all.length + countedToo(kits) }),
        }}
      />
      <Grid>
        {all.slice(0, HOME_CARDS).map((drop, i) => (
          <Cell key={drop.id}>
            <HomeCard
              drop={drop}
              shape="short"
              size="desktop"
              guest={guest}
              priority={i === 0}
              listSettled={liveDrops.includes(drop) ? liveSettled : soonSettled}
            />
          </Cell>
        ))}
      </Grid>
    </section>
  );
}

/** Kits beside the vote card (the board's two), or three when there's no poll to show. */
export function kitsBesideVote(
  kits: Schemas["DropSummary"][],
  vote: boolean,
): Schemas["DropSummary"][] {
  return kits.slice(0, vote ? 2 : 3);
}

export function DesktopKits({
  kits,
  deps,
  guest = true,
}: {
  kits: HomeKits;
  deps: HomeDeps;
  /** Signed in (F97): the kits' Join and the vote card signed in, no "Coming next…" (the board's). */
  guest?: boolean;
}) {
  const t = useT("home");
  const id = useId();
  const poll = useCurrentPoll(deps);
  // A poll, or one still on its way: its column is kept (no kit jumping out as it arrives).
  const vote = poll.isPending || Boolean(poll.data);
  if (kits.live.data === undefined || kits.upcoming.data === undefined) return null;
  const shown = kitsBesideVote(kitsToShow(kits.live.data.items, kits.upcoming.data.items), vote);
  const voteCell = vote ? (
    <Cell>
      <VoteSection guest={guest} deps={deps} flush />
    </Cell>
  ) : null;
  if (shown.length === 0) {
    // No kits: the vote alone, its own heading in the card (no "Start a business" over nothing).
    return voteCell ? (
      <div className={styles.section}>
        <Grid top>{voteCell}</Grid>
      </div>
    ) : null;
  }
  return (
    <section aria-labelledby={id} className={styles.section}>
      <Head id={id} title={t("kits.title")} seeAll={{ href: "/drops/", label: t("seeAll") }} />
      <SubLine api={deps.api ?? appApi} kits={shown} className={styles.sub} />
      <Grid top>
        {shown.map((drop) => (
          <Cell key={drop.id}>
            <KitCard drop={drop} guest={guest} fluid />
          </Cell>
        ))}
        {voteCell}
      </Grid>
      {guest ? <p className={styles.next}>{t("kits.next")}</p> : null}
    </section>
  );
}

export function DesktopWinners(deps: HomeDeps) {
  const t = useT("home");
  const id = useId();
  const winners = useWinners(deps);
  // A failed read hides the section and nothing else (the phone's rule).
  if (winners.data === undefined) return null;
  const items = winners.data.items;
  return (
    <section aria-labelledby={id} className={styles.section}>
      <Head
        id={id}
        title={t("winners")}
        seeAll={items.length > 0 ? { href: "/winners/", label: t("seeAll") } : undefined}
      />
      <Grid>
        {items.length === 0 ? (
          <Cell>
            <FirstWinners className="" />
          </Cell>
        ) : (
          items.slice(0, DESKTOP_WINNERS).map((winner) => (
            <Cell key={winner.dropId}>
              <WinnerCard winner={winner} fluid />
            </Cell>
          ))
        )}
      </Grid>
    </section>
  );
}
