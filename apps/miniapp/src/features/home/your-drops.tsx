"use client";

// "Your drops" (V3's board "Home (Next up outbid)", FRONTEND §4 item 5; F80 over F26a's): the user's active drops as
// F77's small cards scrolling sideways (`GET /me/drops?tab=active`): the picture, "Tonight · 8:00 PM" (a running drop:
// "Live now"), the name and "✓ You're in", each to its room (running) or waiting room. The live state (outbid, leading,
// the clock) is Next up's now, so the cards follow nothing. Hidden while loading, when empty, or when the read failed
// (only this section). `rowState` stays here: My drops reads its state lines by it.
import type { Schemas } from "@drop/api";
import type { You } from "@drop/live";
import { useT } from "@drop/i18n";
import { useId } from "react";
import { cardHref } from "../drops/drop-card-action";
import { stillToPlay } from "../drops/ended-statuses";
import { useMyDrops, type HomeDeps } from "./home-data";
import { SectionHeader } from "./section-header";
import { SmallCard } from "./small-card";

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

export function YourDrops(deps: HomeDeps) {
  const t = useT("home");
  const id = useId();
  const mine = useMyDrops(deps);
  // Active is the drops still to play: an ended drop's row (an event's status in the cache) isn't shown (F75b).
  const rows = (mine.data?.items ?? []).filter(stillToPlay);
  if (rows.length === 0) return null;
  return (
    <section aria-labelledby={id} className="mt-s-7">
      <SectionHeader id={id} title={t("yours")} seeAllHref="/me/drops/" small />
      <ul className="-mx-page-x mt-s-4 flex gap-s-4 overflow-x-auto px-page-x pb-s-2">
        {rows.map((row) => {
          const running = isRunning(row);
          return (
            <li key={row.dropId} className="flex">
              <SmallCard
                href={
                  (cardHref(running ? "/drop/live" : "/drop/wait", {
                    id: row.dropId,
                    code: row.code,
                  }) ?? "/me/drops/") as `/${string}`
                }
                name={row.product.name}
                imageUrl={row.product.imageSmall ?? row.product.image}
                startAt={row.startAt}
                live={running}
              />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
