"use client";

// Next up (docs/drop-handoff-v3/FRONTEND.md §4 item 3, BACKEND.md §5; F80): the signed-in Home's one most useful step,
// picked on the phone (pick.ts) from what Home already reads — `/me` (the pending claim), `/me/drops?tab=active`, the two
// lists — and follows: each running drop the player is in is followed through the card slots (one channel per drop,
// shared with Starting soon's card; Your drops' small cards follow nothing now, so the drops followed stay main's). The
// room's `you` and snapshot change the card in place (outbid ⇄ leading) with no read; the row's numbers stand in until
// the room speaks. Nothing is shown before the reads it needs have answered (no join flashing before an outbid; the
// lists below show the loading cards).
import type { Schemas } from "@drop/api";
import type { You } from "@drop/live";
import { useNowSelect } from "@drop/ui";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";
import { useEndedInCache } from "../../drops/ended-drop";
import { stillToPlay } from "../../drops/ended-statuses";
import { listSettled, useFollowedDrop } from "../../drops/live-clock";
import { useLiveSlots, useServerOffset } from "../../drops/live-slots";
import { useOverdue, type ReadAt } from "../../my-drops/use-overdue";
import type { DropList } from "../drop-list";
import { useMe, useMyDrops, type HomeDeps } from "../home-data";
import { NextUpCard } from "./next-up-card";
import {
  joinedUpcoming,
  pickNextUp,
  startsWithin,
  type Followed,
  type NextUp as NextUpStep,
} from "./pick";

type Row = Schemas["MyDropRow"];
type Drop = Schemas["DropSummary"];

const isRunning = (row: Row) => row.status === "LIVE" || row.status === "PAUSED";

const sameFollowed = (a: Followed | undefined, b: Followed | undefined) =>
  a === b ||
  (a !== undefined &&
    b !== undefined &&
    a.done === b.done &&
    a.leaderHandle === b.leaderHandle &&
    a.maxSpendSantim === b.maxSpendSantim &&
    (a.you === b.you ||
      (a.you !== null &&
        b.you !== null &&
        a.you.isLeader === b.you.isLeader &&
        a.you.bidsUsed === b.you.bidsUsed &&
        a.you.maxBids === b.you.maxBids &&
        a.you.spentSantim === b.you.spentSantim &&
        a.you.nextFeeSantim === b.you.nextFeeSantim)));

type Report = (dropId: string, followed: Followed | undefined) => void;

/**
 * A running drop the player is in, followed for the pick: the room's `you` (its last one, kept through a gap; null until
 * one comes), its snapshot's leader and maximum, and whether it is done (an end from the socket or the cache, or past its deadline: `useOverdue`, as Your
 * drops had it). Its probe sits in the section at the top of Home, so the slot counts it near the screen.
 */
function Follower({
  row,
  readAt,
  settled,
  report,
}: {
  row: Row;
  readAt: ReadAt | null;
  settled: boolean;
  report: Report;
}) {
  const endedInCache = useEndedInCache(row.dropId);
  const [ended, setEnded] = useState(false);
  const { ref, live, followed } = useFollowedDrop(row.dropId, {
    listSettled: settled,
    ended: ended || endedInCache,
  });
  // An end seen once is kept: a drop never un-ends (F75b, as Your drops' row).
  if (!ended && (endedInCache || live.end !== null)) setEnded(true);
  const overdue = useOverdue(row, live, followed, readAt);
  const slots = useLiveSlots();
  const snapshot = followed ? live.snapshot : null;
  // The room's last `you`, kept through the gaps where the client clears it (a seq gap, a reconnect, the slot let go
  // while hidden or scrolled away) until the next one: never the older `/me/drops` row once the room has spoken (review
  // L1). Only while it is newer than the row's read (a later read of My drops decides then).
  const [kept, setKept] = useState<You | null>(null);
  const current = followed ? live.you : null;
  if (current !== null && current !== kept) setKept(current);
  const last = current ?? kept;
  const room =
    last !== null &&
    (readAt === null || readAt.serverMs === null || Date.parse(last.serverTime) >= readAt.serverMs)
      ? last
      : null;
  const done = ended || endedInCache || overdue;
  // A kept `you` leads only while no later bid has come (the snapshot's seq past it: someone bid since).
  const isLeader =
    room === null
      ? undefined
      : room.isLeader && (current !== null || snapshot === null || snapshot.seq <= room.seq);
  const bidsUsed = room?.bidsUsed;
  const maxBids = room?.maxBids;
  const spentSantim = room?.spentSantim;
  const nextFeeSantim = room?.nextFeeSantim;
  const leaderHandle = snapshot?.leaderHandle ?? null;
  const maxSpendSantim = snapshot?.maxSpendSantim ?? null;
  // The server's offset for the countdowns that follow no drop (the waiting card, the window), as the cards keep it
  // (review L5).
  const offsetMs = followed ? live.serverOffsetMs : null;
  useEffect(() => {
    if (offsetMs !== null) slots.rememberOffset(offsetMs);
  }, [offsetMs, slots]);
  useEffect(() => {
    report(
      row.dropId,
      isLeader === undefined ||
        bidsUsed === undefined ||
        maxBids === undefined ||
        spentSantim === undefined ||
        nextFeeSantim === undefined
        ? { you: null, leaderHandle, maxSpendSantim, done }
        : {
            you: { isLeader, bidsUsed, maxBids, spentSantim, nextFeeSantim },
            leaderHandle,
            maxSpendSantim,
            done,
          },
    );
  }, [
    report,
    row.dropId,
    isLeader,
    bidsUsed,
    maxBids,
    spentSantim,
    nextFeeSantim,
    leaderHandle,
    maxSpendSantim,
    done,
  ]);
  useEffect(() => () => report(row.dropId, undefined), [report, row.dropId]);
  return <span ref={ref} aria-hidden="true" className="block" />;
}

/** The joined drops starting within the window by the server's clock, re-worked out each second (a string, so no churn). */
function useStartingSoon(joined: readonly Drop[]): ReadonlySet<string> {
  const offset = useServerOffset();
  const ids = useNowSelect(1000, (now) =>
    now === null
      ? ""
      : joined
          .filter((drop) => startsWithin(drop, now, offset ?? 0))
          .map((drop) => drop.id)
          .join(" "),
  );
  return useMemo(() => new Set(ids === "" ? [] : ids.split(" ")), [ids]);
}

/** What a Next up card gets: the step, whether My drops is settled, and the skip for a live drop that ended. */
export type NextUpCardProps = {
  pick: NextUpStep;
  listSettled: boolean;
  onSkip: (dropId: string) => void;
};

export function NextUp({
  live,
  upcoming,
  joinedPending,
  deps,
  Card = NextUpCard,
  className = "mt-s-6",
  placeholder = null,
}: {
  live: DropList;
  upcoming: DropList;
  joinedPending: boolean;
  deps: HomeDeps;
  /** The card for the step: the phone's, or the desktop page's wide one (F97 plan D4). Same pick, followers and rules. */
  Card?: ComponentType<NextUpCardProps>;
  /** The section's box (the phone's 24 px above it). */
  className?: string;
  /** Drawn while the pick's reads are out (F98: the desktop page's wide card skeleton); the phone draws nothing. */
  placeholder?: ReactNode;
}) {
  const me = useMe(deps);
  const mine = useMyDrops(deps);
  const [followed, setFollowed] = useState<Readonly<Record<string, Followed | undefined>>>({});
  const report = useCallback<Report>((dropId, value) => {
    setFollowed((previous) =>
      sameFollowed(previous[dropId], value) ? previous : { ...previous, [dropId]: value },
    );
  }, []);
  // Live drops the socket or the cache says ended: no join step for them (a pause only hides the card's button).
  const [skipped, setSkipped] = useState<ReadonlySet<string>>(() => new Set());
  const skip = useCallback((dropId: string) => {
    setSkipped((previous) => (previous.has(dropId) ? previous : new Set(previous).add(dropId)));
  }, []);
  // A drop a list's cached row says ended (an event's status) is done here too, whatever My drops' older read says.
  const endedInLists = new Set(
    [...(live.data?.items ?? []), ...(upcoming.data?.items ?? [])]
      .filter((drop) => !stillToPlay(drop))
      .map((drop) => drop.id),
  );
  const rows = (mine.data?.items ?? []).filter(
    (row) => stillToPlay(row) && !endedInLists.has(row.dropId),
  );
  const liveDrops = (live.data?.items ?? []).filter(
    (drop) => stillToPlay(drop) && !skipped.has(drop.id),
  );
  const upcomingDrops = (upcoming.data?.items ?? []).filter(stillToPlay);
  const startingSoon = useStartingSoon(joinedUpcoming(upcomingDrops));
  const readAt: ReadAt | null = mine.data
    ? { serverMs: mine.data.readAtServerMs, clientMs: mine.dataUpdatedAt }
    : null;
  const settled = listSettled(mine);
  // The reads the pick needs (a failed one counts as answered: the pick goes on without it).
  const pending = me.isPending || mine.isPending || live.isPending || upcoming.isPending;
  const pick = pending
    ? null
    : pickNextUp({
        claim: me.data?.pendingClaim,
        rows,
        followed,
        live: liveDrops,
        upcoming: upcomingDrops,
        joinedPending,
        startingSoon,
      });
  return (
    <div className={className || undefined}>
      {rows.filter(isRunning).map((row) => (
        <Follower key={row.dropId} row={row} readAt={readAt} settled={settled} report={report} />
      ))}
      {pick ? (
        <Card pick={pick} listSettled={settled} onSkip={skip} />
      ) : pending ? (
        placeholder
      ) : null}
    </div>
  );
}
