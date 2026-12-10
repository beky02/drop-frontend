"use client";

// A notice in the desktop bell's panel (F108; the board's rows): the page's text and link (`useNoticeView`, F32a), in the
// board's look: a 40 px round tile per kind (plan D1), the title and its one line, the short age on the right (D2) with
// the red dot under it while unread. A tap on an unread row sends the page's one read mark and the link goes on without
// waiting (F32a review Q3); a row already read sends nothing; a notice the app can't write opens nothing.
import { useT } from "@drop/i18n";
import Link from "next/link";
import type { ReactNode } from "react";
import { useNoticeView, type Notice } from "../components/notification-row";
import styles from "./bell-panel.module.css";
import { useNoticeAge } from "./notice-age";

type Tone = "red" | "mint" | "green" | "gold" | "indigo";
type Glyph = "bell" | "clock" | "wallet" | "trophy" | "refund";

/** The board's tiles by kind (plan D1): an outbid, a start, money in, a win; the others the page's glyph. */
const KIND: Partial<Record<Notice["type"], readonly [Tone, Glyph]>> = {
  OUTBID: ["red", "bell"],
  DROP_STARTING: ["mint", "clock"],
  DROP_POSTPONED: ["mint", "clock"],
  DEMO_CREDIT: ["green", "wallet"],
  DROP_CANCELLED: ["green", "refund"],
  WINNER_ANNOUNCED: ["gold", "trophy"],
  PRIZE_WAITING: ["gold", "trophy"],
  CLAIM_UPDATE: ["gold", "trophy"],
};
/** A notice the app can't write (the page's generic row). */
const GENERIC = ["indigo", "bell"] as const;

/** The board's glyphs: 18 px on a 24 grid, stroke 2, round caps. */
const GLYPHS: Record<Glyph, ReactNode> = {
  bell: (
    <>
      <path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z" />
      <path d="M10 20a2 2 0 0 0 4 0" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  wallet: (
    <>
      <path d="M3 7a2 2 0 0 1 2-2h13v4" />
      <path d="M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2z" />
      <circle cx="16" cy="14.5" r="1.2" />
    </>
  ),
  trophy: (
    <>
      <path d="M8 4h8v5a4 4 0 0 1-8 0z" />
      <path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4" />
      <path d="M12 13v4M8 21h8M9 17h6" />
    </>
  ),
  refund: (
    <>
      <path d="M4 12a8 8 0 1 0 2.3-5.7" />
      <path d="M4 4v4h4" />
    </>
  ),
};

export function PanelRow({
  notice,
  nowMs,
  onOpen,
}: {
  notice: Notice;
  /** The now its age is worked out from. */
  nowMs: number;
  /** Marks an unread notice read (the page's `markOne`). */
  onOpen: (id: string) => void;
}) {
  const t = useT("notifications");
  const view = useNoticeView()(notice, nowMs);
  const age = useNoticeAge()(notice.createdAt, nowMs);
  const unread = notice.readAt === null;
  const [tone, glyph] = view.href === null ? GENERIC : (KIND[notice.type] ?? GENERIC);
  const body = (
    <>
      <span aria-hidden="true" data-tone={tone} className={`${styles.tile} ${styles[tone]}`}>
        <svg
          width={18}
          height={18}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {GLYPHS[glyph]}
        </svg>
      </span>
      {/* The spaces keep the link's name in words ("… Galaxy A17 Bid back · ETB 10 1 min Unread"): its parts are
          blocks and flex items, which the name joins as they are. */}
      <span className={styles.text}>
        <span className={styles.rowTitle}>{view.title}</span>
        {view.sub ? (
          <>
            {" "}
            <span className={styles.sub}>{view.sub}</span>
          </>
        ) : null}
      </span>{" "}
      <span className={styles.side}>
        <span>{age}</span>
        {unread ? (
          <>
            {" "}
            <span aria-hidden="true" data-unread="" className={styles.dot} />
            <span className="sr-only">{t("unread")}</span>
          </>
        ) : null}
      </span>
    </>
  );
  const row = `${styles.row} ${unread ? styles.unread : ""}`;
  return view.href ? (
    <Link
      href={view.href}
      prefetch={false}
      onClick={unread ? () => onOpen(notice.id) : undefined}
      className={`${row} focus-ring`}
    >
      {body}
    </Link>
  ) : (
    <div className={row}>{body}</div>
  );
}
