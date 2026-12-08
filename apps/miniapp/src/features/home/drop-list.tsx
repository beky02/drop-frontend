"use client";

// V3's drop list on Home (docs/drop-handoff-v3/FRONTEND.md §2 item 6 and §4 item 6; F77 plan D14): "Live & coming up"
// for a guest, "Starting soon" when signed in, by one rule: live drops first, then the soonest (each list's own order),
// three cards (a short card, then two rows), then "See all N drops" (every drop still to play) → Drops. The lists are
// today's reads (public, token-less, with "joined" put back from the user's own). A failed list read is the G-state
// with its retry (F04 A8), an empty pair is V2's empty state.
import { toProblem, type Schemas } from "@drop/api";
import { useT } from "@drop/i18n";
import { States } from "@drop/ui";
import { Button, EmptyState, Skeleton } from "@drop/ui/kit";
import type { UseQueryResult } from "@tanstack/react-query";
import { useId } from "react";
import { GenericError } from "../../components/generic-error";
import { stillToPlay } from "../drops/ended-statuses";
import { merged } from "../drops/drops-filter";
import { listSettled } from "../drops/live-clock";
import { HomeCard } from "./home-card";
import { SectionHeader } from "./section-header";
import { useSlow } from "./use-slow";

/** Cards on Home before "See all N drops" (the boards' short card and two rows). */
export const HOME_CARDS = 3;

/** The other drops still to play that "See all N" counts (each once). */
export function countedToo(lists: { live: DropList; upcoming: DropList } | undefined): number {
  if (!lists) return 0;
  return merged(
    (lists.live.data?.items ?? []).filter(stillToPlay),
    (lists.upcoming.data?.items ?? []).filter(stillToPlay),
  ).length;
}

export type DropList = UseQueryResult<{ items: Schemas["DropSummary"][] }>;

export function HomeDropList({
  title,
  live,
  upcoming,
  joinedPending,
  guest,
  alsoCounted,
}: {
  title: string;
  live: DropList;
  upcoming: DropList;
  /** "Joined" is still unknown for a signed-in user: the cards wait (no Join on a drop the user is in). */
  joinedPending: boolean;
  guest: boolean;
  /** Drops not in these cards but on Drops, counted in "See all N" (the guest's kits, F83: Drops lists every drop). */
  alsoCounted?: { live: DropList; upcoming: DropList };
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
      <div className="mt-s-9">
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
      <div className="mt-s-9 flex flex-col gap-s-7" aria-busy="true">
        {slow ? (
          <p className="text-center text-body-s text-text-3">{states("loadingSlow")}</p>
        ) : null}
        <Skeleton variant="card" count={2} />
      </div>
    );
  }
  // An ended drop's row (an event's status in the cache) is no card (F75b).
  const liveDrops = live.data!.items.filter(stillToPlay);
  const soonDrops = upcoming.data!.items.filter(stillToPlay);
  if (liveDrops.length === 0 && soonDrops.length === 0) {
    // Only kits on sale (the guest's row shows them): no "nothing to play" line above it (review Q5).
    if (countedToo(alsoCounted) > 0) return null;
    return (
      <div className="mt-s-9">
        <EmptyState title={drops("endTitle")} body={drops("endSub")} />
      </div>
    );
  }
  // Each drop once: a drop that just started can be in a fresh live list and a cached upcoming one; the live copy wins
  // (review L1, Drops' rule).
  const all = merged(liveDrops, soonDrops);
  const shown = all.slice(0, HOME_CARDS);
  const liveSettled = listSettled(live);
  const soonSettled = listSettled(upcoming);
  return (
    <section aria-labelledby={id} className="mt-s-10">
      <SectionHeader id={id} title={title} seeAllHref="/drops/" />
      <ul className="mt-s-5 flex flex-col gap-s-5">
        {shown.map((drop, i) => (
          <li key={drop.id} className="empty:hidden">
            <HomeCard
              drop={drop}
              shape={i === 0 ? "short" : "row"}
              guest={guest}
              priority={i === 0}
              listSettled={liveDrops.includes(drop) ? liveSettled : soonSettled}
            />
          </li>
        ))}
      </ul>
      <div className="mt-s-5">
        <Button variant="secondary" href="/drops/">
          {t("allDrops", { count: all.length + countedToo(alsoCounted) })}
        </Button>
      </div>
    </section>
  );
}
