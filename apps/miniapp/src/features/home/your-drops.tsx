"use client";

// "Your drops" (the boards' V2Home, F26a): the user's active drops side by side (`GET /me/drops?tab=active`), each to
// its room (live) or waiting room (upcoming). The state line is the server's (`mine`, `leaderHandle`): leading,
// outbid, or in. A live row's clock follows the drop through the cards' slots (one channel per drop, shared with its
// DropCard). Hidden while loading, when empty, or when the read failed (only this section).
import type { Schemas } from "@drop/api";
import { useDateLine, useFormatEtb, useT } from "@drop/i18n";
import { useNow } from "@drop/ui";
import { MiniDropCard } from "@drop/ui/kit";
import { useId } from "react";
import { dropHref } from "../../lib/links";
import { ShellLink } from "../../shell/shell-link";
import { LiveClockText, useFollowedDrop } from "../drops/live-clock";
import { useMyDrops, type HomeDeps } from "./home-data";
import { SectionHeader } from "./section-header";

type Row = Schemas["MyDropRow"];

const isRunning = (row: Row) => row.status === "LIVE" || row.status === "PAUSED";

/** The row's state line and tone, from the server's numbers only (never optimistic, CLAUDE.md rule 2). */
export function rowState(
  row: Row,
):
  | { key: "mLead" | "mIn"; tone: "green" }
  | { key: "mOut"; tone: "amber"; feeSantim: number }
  | { key: "mOutbid"; tone: "amber" } {
  if (isRunning(row) && row.mine.isLeader) return { key: "mLead", tone: "green" };
  if (isRunning(row) && row.mine.bidsUsed > 0 && row.leaderHandle !== null) {
    // "Outbid · bid back ETB 10" with the next bid's fee from the API (the owner, 27 Nov); no bid left: "Outbid".
    return row.mine.nextFeeSantim === null
      ? { key: "mOutbid", tone: "amber" }
      : { key: "mOut", tone: "amber", feeSantim: row.mine.nextFeeSantim };
  }
  return { key: "mIn", tone: "green" };
}

function LiveBadge({ row }: { row: Row }) {
  const common = useT("common");
  const { ref, live, followed } = useFollowedDrop(row.dropId);
  return (
    <span ref={ref} className="flex items-center gap-s-2">
      <span className="inline-flex h-5.5 items-center rounded-pill bg-red px-s-3 text-micro font-bold text-white">
        {common("statusLive")}
      </span>
      <span className="text-micro font-extrabold text-text-2 tabular-nums">
        <LiveClockText dropId={row.dropId} live={live} followed={followed} />
      </span>
    </span>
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
  const etb = useFormatEtb();
  const id = useId();
  const mine = useMyDrops(deps);
  const rows = mine.data?.items ?? [];
  if (rows.length === 0) return null;
  return (
    <section aria-labelledby={id} className="mt-s-7">
      <SectionHeader id={id} title={t("yours")} seeAllHref="/me/drops/" small />
      <ul className="-mx-page-x mt-s-4 flex gap-s-4 overflow-x-auto px-page-x pb-s-2">
        {rows.map((row) => {
          const state = rowState(row);
          const href =
            dropHref(isRunning(row) ? "/drop/live" : "/drop/wait", { id: row.dropId }) ??
            "/me/drops/";
          return (
            <li key={row.dropId} className="flex">
              <MiniDropCard
                name={row.product.name}
                imageUrl={row.product.imageSmall}
                badge={isRunning(row) ? <LiveBadge row={row} /> : <StartBadge row={row} />}
                stateLine={
                  state.key === "mOut" ? t("mOut", { fee: etb(state.feeSantim) }) : t(state.key)
                }
                tone={state.tone}
                href={href}
                Link={ShellLink}
              />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
