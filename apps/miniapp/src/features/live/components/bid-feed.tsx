"use client";

// The latest bids (boards.md §5): three rows, newest first — the avatar, the handle (+ "(you)" on the user's own rows),
// the mask the API gave (else "Verified · number hidden"), "#seq" and how long ago on the server's clock (core-ts
// `agoParts` with the offset, on the shared ticker: rule 4), and "Full bid log ›".
import { agoParts } from "@drop/core-ts";
import { useFormatNumber, useT } from "@drop/i18n";
import type { Snapshot } from "@drop/live";
import { useNow } from "@drop/ui";
import { Avatar, MaskedPhone } from "@drop/ui/kit";
import { useId } from "react";
import { ShellLink } from "../../../shell/shell-link";

/** A row the feed draws: the snapshot's, or a practice bid (F35) with its own name and line. */
export type FeedRow = Pick<Snapshot["recentBids"][number], "seq" | "handle" | "at"> & {
  phoneMask?: string | null | undefined;
  /** Practice: the name shown as it is (no "(you)" after it), in place of the handle. */
  name?: string;
  /** Practice: the line under the name in place of the phone mask ("Practice bot"); null for none. */
  note?: string | null;
};
type Row = FeedRow;

/** How many rows the room shows (the board's three). */
export const FEED_ROWS = 3;

/**
 * The newest `count` bids (the phone's `FEED_ROWS`; the desktop log's six, F106), newest first (the snapshot keeps them
 * oldest first, as the server sends them).
 */
export function latestBids<R extends Row>(rows: readonly R[], count = FEED_ROWS): R[] {
  return [...rows].sort((a, b) => b.seq - a.seq).slice(0, count);
}

/** How long ago a bid was, on the server's clock and the shared ticker (shared with the desktop log, F106). */
export function Age({ at, serverOffsetMs }: { at: string; serverOffsetMs: number }) {
  const t = useT("live");
  const now = useNow(1000);
  if (now === null) return null;
  const { minutes, seconds } = agoParts({ atMs: Date.parse(at), clientNowMs: now, serverOffsetMs });
  if (minutes > 0) return <>{t("agoMin", { n: minutes })}</>;
  return <>{seconds === 0 ? t("now") : t("ago", { n: seconds })}</>;
}

export function BidFeed({
  rows,
  myHandle,
  serverOffsetMs,
  logHref,
}: {
  rows: readonly Row[];
  /** The user's handle (`GET /me`), for "(you)"; null until it answers. */
  myHandle: string | null;
  serverOffsetMs: number;
  /** The bid log (`/drop/bids`), or null when the drop can't be linked. */
  logHref: string | null;
}) {
  const t = useT("live");
  const num = useFormatNumber();
  const titleId = useId();
  const latest = latestBids(rows);
  return (
    <section aria-labelledby={titleId}>
      <div className="flex items-center justify-between px-s-1 pb-s-1">
        <h2 id={titleId} className="text-body-s font-bold text-text">
          {t("feedTitle")}
        </h2>
        {logHref ? (
          <ShellLink
            href={logHref}
            // Its 48 px target is its own box (checkScreen), drawn over the header's space, not adding to it (review D1).
            className="-my-4 flex min-w-12 items-center py-4 text-caption font-bold text-link focus-ring"
          >
            {t("log")}
            <span aria-hidden="true">&nbsp;›</span>
          </ShellLink>
        ) : null}
      </div>
      <ul className="flex flex-col">
        {latest.map((row) => {
          const you = myHandle !== null && row.handle === myHandle;
          return (
            <li
              key={row.seq}
              data-you={you || undefined}
              className={`flex min-h-11.5 items-center gap-s-4 rounded-md px-s-3 py-s-1 ${you ? "bg-indigo-tint" : ""}`}
            >
              <Avatar nickname={row.name ?? row.handle} size="sm" decorative />
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="flex min-w-0 items-baseline gap-s-1 text-body-s font-bold text-text">
                  <span className="truncate">{row.name ?? row.handle}</span>
                  {/* The Amharic "(እርስዎ)" stays whole next to a long handle (F13 D4). */}
                  {you && row.name === undefined ? (
                    <span className="shrink-0 whitespace-nowrap">{t("you")}</span>
                  ) : null}
                </span>
                {row.note === undefined ? (
                  <MaskedPhone
                    phoneMask={row.phoneMask ?? null}
                    className="text-micro text-text-3"
                  />
                ) : row.note ? (
                  <span className="text-micro text-text-3">{row.note}</span>
                ) : null}
              </div>
              <div className="flex shrink-0 flex-col items-end text-micro text-text-3 tabular-nums">
                <b className="text-text-2">{t("seq", { seq: num(row.seq) })}</b>
                <Age at={row.at} serverOffsetMs={serverOffsetMs} />
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
