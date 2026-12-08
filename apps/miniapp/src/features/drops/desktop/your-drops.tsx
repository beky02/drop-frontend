"use client";

// The desktop sidebar's Your drops (F94 scope 4, plan D11): up to 3 of the user's drops still to play, from the
// `GET /me/drops?tab=active` read the Joined filter already holds (one cache entry, no call more; drop-backend's PM, 8
// Dec: no `yourDrops` field). Live first, then by start. Each row: the dot (red live, mint joined), the name and its line
// from the server's numbers (your-drop-line.ts): a running row follows its drop through the page's live slots (the same
// channel as its Live now card, no read) and takes the room's `you` over the row's `mine`. A live row opens the room, an
// upcoming one the drop. "My drops ›" at the bottom. Hidden while loading, on failure and with no rows.
import type { ApiClient, Schemas } from "@drop/api";
import { useFormatDate, useT } from "@drop/i18n";
import { useQuery } from "@tanstack/react-query";
import { useId } from "react";
import type { Session } from "../../../lib/session";
import { useSettledSession } from "../../../lib/use-settled-session";
import { ShellLink } from "../../../shell/shell-link";
import { useServerMinute } from "../../home/card-parts";
import { useDayWord } from "../../home/day-word";
import { cardHref } from "../drop-card-action";
import { useFollowedDrop } from "../live-clock";
import { myActiveDropsOptions } from "../use-joined";
import styles from "./desktop.module.css";
import { isRunningRow, yourDropLine, yourDropRows } from "./your-drop-line";

type Row = Schemas["MyDropRow"];

export function YourDrops({ deps }: { deps: { api: ApiClient; session: Session } }) {
  const t = useT("drops");
  const common = useT("common");
  const id = useId();
  const { signedIn } = useSettledSession(deps.session);
  // useJoined's query with its options: the same cache entry (no read more).
  const mine = useQuery(myActiveDropsOptions(deps.api, signedIn));
  const rows = yourDropRows(mine.data?.items ?? []);
  if (rows.length === 0) return null;
  return (
    <section aria-labelledby={id} data-yours="" className={`${styles.card} ${styles.yours}`}>
      <h2 id={id} className={styles.yoursTitle}>
        {t("yoursT")}
      </h2>
      <ul className={styles.yoursList}>
        {rows.map((row) =>
          isRunningRow(row) ? (
            <RunningRow key={row.dropId} row={row} />
          ) : (
            <SoonRow key={row.dropId} row={row} />
          ),
        )}
      </ul>
      <ShellLink href="/me/drops/" className={`${styles.cardLink} ${styles.myDrops} focus-ring`}>
        {common("navMyDrops")}
        <span aria-hidden="true">&nbsp;›</span>
      </ShellLink>
    </section>
  );
}

/**
 * A running row: it follows its drop and opens the live room. While the slot is granted and the socket is live, the
 * room's `you` decides the line (the row's numbers until it comes). Stale or offline, the last `you` may no longer be
 * true, so the row says "you're in", which always is (the review's L1). Not followed: the row's own numbers.
 */
function RunningRow({ row }: { row: Row }) {
  const t = useT("drops");
  const { ref, live, followed } = useFollowedDrop(row.dropId);
  const line = !followed
    ? yourDropLine(row)
    : live.connection === "live"
      ? yourDropLine(row, live.you)
      : "in";
  const text = line === "lead" ? t("yourLead") : line === "outbid" ? t("yourOutbid") : t("yourIn");
  return (
    // The slot's mark (near the screen) on the row.
    <li ref={ref}>
      <RowLink
        href={cardHref("/drop/live", { id: row.dropId, code: row.code })}
        name={row.product.name}
        line={text}
        live
      />
    </li>
  );
}

/** An upcoming row: "Sat, 8:00 PM · you're in" (Today, Tomorrow or the weekday, Addis time), to the drop. */
function SoonRow({ row }: { row: Row }) {
  const t = useT("drops");
  const formatDate = useFormatDate();
  const dayWord = useDayWord();
  // Today, Tomorrow or the weekday by the server's minute (the tiles' day chips' rule).
  const now = useServerMinute(Date.parse(row.startAt));
  return (
    <li>
      <RowLink
        href={cardHref("/drop", { id: row.dropId, code: row.code })}
        name={row.product.name}
        line={t("yourSoon", {
          day: dayWord(row.startAt, now),
          time: formatDate(row.startAt, "clock"),
        })}
        live={false}
      />
    </li>
  );
}

function RowLink({
  href,
  name,
  line,
  live,
}: {
  href: string | null;
  name: string;
  line: string;
  live: boolean;
}) {
  return (
    <ShellLink
      href={(href ?? "/me/drops/") as `/${string}`}
      className={`${styles.yourRow} focus-ring`}
    >
      <span aria-hidden="true" data-live={live || undefined} className={styles.dot} />
      <span className={styles.yourText}>
        <span className={styles.yourName}>{name}</span>
        <span className={styles.yourLine}>{line}</span>
      </span>
    </ShellLink>
  );
}
