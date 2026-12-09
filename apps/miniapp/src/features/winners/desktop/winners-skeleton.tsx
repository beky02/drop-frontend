"use client";

// Winners' desktop shape before its content (F100 plan D6; F98's pattern; no loading board, the board's blocks at their
// sizes): the header (the real title and line: static copy) and 6 card skeletons, 3 across. In the first load, not the
// desktop chunk: WinnersScreen draws it by CSS from 1024 px before the width is known (the exported HTML) and as the
// chunk's holding; the chunk draws the same header and cards while the first page loads, so nothing moves between
// moments. Shapes are hidden from screen readers. No slow-network note: G1's only line names drops ("Drops will appear
// in a moment"), and the phone Winners shows none (plan D11).
import { useT } from "@drop/i18n";
import type { ReactNode } from "react";
import { CARD, SHAPE, WELL, WRAP } from "../../../shell/desktop/skeleton-shapes";
import styles from "./skeleton.module.css";

/** The page box under the top bar (the skeleton's and the page's: the same 40 px above the header). */
export const WINNERS_PAGE = styles.page;
/** The cards' grid: three across, 24 px apart (the skeleton's and the page's list). */
export const WINNERS_GRID = styles.grid;

/**
 * The header row: "Winners" (40/48) and the board's line, up to 620 px; at its right `aside`, the slot F100b fills with
 * the 3 number cards (shown from 10 winners: the owner, 8 Dec). Empty until request 028's stats are synced.
 */
export function WinnersHead({ aside }: { aside?: ReactNode }) {
  const t = useT("winners");
  const common = useT("common");
  return (
    <div className={styles.head}>
      <div className={styles.intro}>
        <h1 className={styles.title}>{common("navWinners")}</h1>
        <p className={styles.sub}>{t("desk.sub")}</p>
      </div>
      {aside ? <div className={styles.aside}>{aside}</div> : null}
    </div>
  );
}

function CardSkeleton() {
  return (
    <li aria-hidden="true" data-card-skeleton="" className={`${CARD} ${styles.card}`}>
      <span className={`${WELL} ${styles.stage}`} />
      <span className={styles.body}>
        <span className={`${SHAPE} ${styles.name}`} />
        <span className={`${SHAPE} ${styles.worth}`} />
        <span className={styles.who}>
          <span className={`${WELL} ${styles.avatar}`} />
          <span className={styles.lines}>
            <span className={`${SHAPE} ${styles.handle}`} />
            <span className={`${SHAPE} ${styles.mask}`} />
          </span>
          <span className={`${SHAPE} ${styles.chip}`} />
        </span>
      </span>
    </li>
  );
}

/** The 6 cards while the first page loads (the handover: "loading shows 6 skeleton cards"). */
export function CardsSkeleton() {
  return (
    <ul aria-busy="true" data-cards-skeleton="" className={styles.grid}>
      {[0, 1, 2, 3, 4, 5].map((n) => (
        <CardSkeleton key={n} />
      ))}
    </ul>
  );
}

/** The whole page's shape: the header, then the 6 cards. */
export function WinnersSkeleton() {
  return (
    <div data-desktop-skeleton="winners" className={styles.page}>
      <main className={WRAP}>
        <WinnersHead />
        <CardsSkeleton />
      </main>
    </div>
  );
}
