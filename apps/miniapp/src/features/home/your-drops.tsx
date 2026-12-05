"use client";

// "Your drops" (the boards' V2Home, F26a): the user's active drops side by side (`GET /me/drops?tab=active`), each to
// its room (live) or waiting room (upcoming). The state line is the server's (`mine`, `leaderHandle`): leading,
// outbid, or in; a live row whose clock ran out "Drop ended · result coming" (0.13.24: no bid is taken then). A live
// row's clock follows the drop through the cards' slots (one channel per drop, shared with its DropCard). Hidden while
// loading, when empty, or when the read failed (only this section).
import type { Schemas } from "@drop/api";
import type { LiveDrop, You } from "@drop/live";
import { useDateLine, useFormatEtb, useT } from "@drop/i18n";
import { useNow } from "@drop/ui";
import { MiniDropCard } from "@drop/ui/kit";
import { useId, useState, type ReactNode } from "react";
import { ShellLink } from "../../shell/shell-link";
import { cardHref } from "../drops/drop-card-action";
import { useEndedInCache } from "../drops/ended-drop";
import { stillToPlay } from "../drops/ended-statuses";
import { LiveClockText, listSettled, useFollowedDrop } from "../drops/live-clock";
import { useOverdue, type ReadAt } from "../my-drops/use-overdue";
import { useMyDrops, type HomeDeps } from "./home-data";
import { SectionHeader } from "./section-header";

type Row = Schemas["MyDropRow"];

const isRunning = (row: Row) => row.status === "LIVE" || row.status === "PAUSED";

/** The user's own numbers on the room channel (`you`) when the row's drop is followed: fresher than the row's. */
type Fresh = Pick<You, "isLeader" | "bidsUsed" | "nextFeeSantim"> | null;

type RowState =
  | { key: "mLead" | "mIn"; tone: "green" }
  | { key: "mEnded"; tone: "neutral" }
  | { key: "mOut"; tone: "amber"; feeSantim: number }
  | { key: "mOutbid"; tone: "amber" };

/**
 * The row's state line and tone, from the server's numbers only (never optimistic, CLAUDE.md rule 2): the room's
 * `you` when it has one (review Q2: a row followed live never keeps a stale "You're leading"), else the row's.
 */
export function rowState(row: Row, fresh: Fresh = null, overdue = false): RowState {
  // Past its deadline a LIVE drop takes no bid (0.13.24): the result is coming, never "bid back" (its next fee is
  // still set).
  if (overdue) return { key: "mEnded", tone: "neutral" };
  const mine = fresh ?? row.mine;
  if (isRunning(row) && mine.isLeader) return { key: "mLead", tone: "green" };
  if (isRunning(row) && mine.bidsUsed > 0 && (fresh !== null || row.leaderHandle !== null)) {
    // "Outbid · bid back ETB 10" with the next bid's fee from the API (the owner, 27 Nov); no bid left: "Outbid".
    return mine.nextFeeSantim === null
      ? { key: "mOutbid", tone: "amber" }
      : { key: "mOut", tone: "amber", feeSantim: mine.nextFeeSantim };
  }
  return { key: "mIn", tone: "green" };
}

function LiveBadge({ row, live, followed }: { row: Row; live: LiveDrop; followed: boolean }) {
  const common = useT("common");
  return (
    <span className="flex items-center gap-s-2">
      <span className="inline-flex h-5.5 items-center rounded-pill bg-red px-s-3 text-micro font-bold text-white">
        {common("statusLive")}
      </span>
      <span className="text-micro font-extrabold text-text-2 tabular-nums">
        <LiveClockText dropId={row.dropId} live={live} followed={followed} />
      </span>
    </span>
  );
}

/** A row's card: its state line, and its link to the room (live) or the waiting room. */
function RowCard({
  row,
  badge,
  fresh = null,
  overdue = false,
}: {
  row: Row;
  badge: ReactNode;
  fresh?: Fresh;
  overdue?: boolean;
}) {
  const t = useT("home");
  const etb = useFormatEtb();
  const state = rowState(row, fresh, overdue);
  const running = isRunning(row);
  const href =
    cardHref(running ? "/drop/live" : "/drop/wait", { id: row.dropId, code: row.code }) ??
    "/me/drops/";
  return (
    <MiniDropCard
      name={row.product.name}
      imageUrl={row.product.imageSmall ?? row.product.image}
      badge={badge}
      stateLine={
        state.key === "mOut"
          ? t("mOut", { fee: etb(state.feeSantim).replace(/ /g, "\u00a0") })
          : t(state.key)
      }
      tone={state.tone}
      href={href}
      Link={ShellLink}
    />
  );
}

/** A live row: follows its drop (sharing its DropCard's slot) for the clock and the user's fresh numbers (`you`). */
function LiveRow({
  row,
  readAt,
  listSettled,
}: {
  row: Row;
  readAt: ReadAt | null;
  listSettled: boolean;
}) {
  // No slot while My drops is read again because it was out of date, nor for a drop its cache says ended (F75b).
  // An end seen once (the drop's own cache, the socket's event) is kept: the row says "result coming", never a leader
  // from the old read once it lets the drop go (review L1/L3).
  const endedInCache = useEndedInCache(row.dropId);
  const [ended, setEnded] = useState(false);
  const { ref, live, followed } = useFollowedDrop(row.dropId, {
    listSettled,
    ended: ended || endedInCache,
  });
  if (!ended && (endedInCache || live.end !== null)) setEnded(true);
  const overdue = useOverdue(row, live, followed, readAt);
  return (
    <div ref={ref} className="flex">
      <RowCard
        row={row}
        fresh={followed ? live.you : null}
        overdue={overdue || ended || endedInCache}
        badge={<LiveBadge row={row} live={live} followed={followed} />}
      />
    </div>
  );
}

function StartBadge({ row }: { row: Row }) {
  const dateLine = useDateLine();
  const now = useNow(60_000);
  return (
    <span className="inline-flex h-5.5 items-center rounded-pill bg-indigo-tint px-s-3 text-micro font-bold text-indigo">
      {dateLine(row.startAt, now ?? Date.parse(row.startAt))}
    </span>
  );
}

export function YourDrops(deps: HomeDeps) {
  const t = useT("home");
  const id = useId();
  const mine = useMyDrops(deps);
  // Active is the drops still to play: an ended drop's row (an event's status in the cache) isn't shown (F75b).
  const rows = (mine.data?.items ?? []).filter(stillToPlay);
  if (rows.length === 0) return null;
  const readAt: ReadAt | null = mine.data
    ? { serverMs: mine.data.readAtServerMs, clientMs: mine.dataUpdatedAt }
    : null;
  return (
    <section aria-labelledby={id} className="mt-s-7">
      <SectionHeader id={id} title={t("yours")} seeAllHref="/me/drops/" small />
      <ul className="-mx-page-x mt-s-4 flex gap-s-4 overflow-x-auto px-page-x pb-s-2">
        {rows.map((row) => (
          <li key={row.dropId} className="flex">
            {isRunning(row) ? (
              <LiveRow row={row} readAt={readAt} listSettled={listSettled(mine)} />
            ) : (
              <RowCard row={row} badge={<StartBadge row={row} />} />
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
