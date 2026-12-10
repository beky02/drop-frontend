"use client";

// The desktop room's bid log card (F106; DkLive): "Bid log", "Every bid, live. Public after the drop.", and the six
// latest bids from the room's own snapshot and events (no read of its own), newest first, row-wise across two columns
// where both fit: the avatar, the handle (+ "(you)" in green on the user's own rows), the bid's place in the drop
// ("#3412": the socket's rows carry no fee, plan D1) and how long ago on the server's clock (rule 4). No phone masks
// (the board shows none; rule 9).
import { useFormatNumber, useT } from "@drop/i18n";
import type { Snapshot } from "@drop/live";
import { Avatar } from "@drop/ui/kit";
import { useId } from "react";
import { Age, latestBids } from "../components/bid-feed";
import styles from "./desktop.module.css";
import { ROOM_BOX } from "./room-skeleton";

/** How many rows the desktop log shows (the board's six). */
export const LOG_ROWS = 6;

export function BidLog({
  rows,
  myHandle,
  serverOffsetMs,
}: {
  rows: Snapshot["recentBids"];
  /** The user's handle (`GET /me`), for "(you)"; null until it answers. */
  myHandle: string | null;
  serverOffsetMs: number;
}) {
  const live = useT("live");
  const desk = useT("liveRoomEdgeCases");
  const num = useFormatNumber();
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className={ROOM_BOX.logCard}>
      <div className={styles.logHead}>
        <h2 id={titleId} className={styles.logT}>
          {desk("logT")}
        </h2>
        <span className={styles.logSub}>{desk("logSub")}</span>
      </div>
      <ul className={styles.logRows}>
        {latestBids(rows, LOG_ROWS).map((row) => {
          const you = myHandle !== null && row.handle === myHandle;
          return (
            <li key={row.seq} data-you={you || undefined} className={styles.logRow}>
              <Avatar nickname={row.handle} size="sm" decorative />
              <b className={`${styles.logName} ${you ? styles.logMe : ""}`}>
                {row.handle}
                {/* The Amharic "(እርስዎ)" stays whole next to a long handle (F13 D4). */}
                {you ? <span className={styles.logYou}> {live("you")}</span> : null}
              </b>
              <span className={styles.logSeq}>{live("seq", { seq: num(row.seq) })}</span>
              <span className={styles.logAgo}>
                <Age at={row.at} serverOffsetMs={serverOffsetMs} />
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
