"use client";

// My drops' desktop shape before its content (F104; F98's pattern; no loading board, the board's blocks at their sizes):
// the title and line, a section title, the live card and two rows, and the side column's cards. In the first load, not
// the desktop chunk: the page draws it by CSS from 1024 px before the width is known (the exported HTML) and as the
// chunk's holding; the chunk draws the same list shapes under its real title while the reads are out, so nothing moves.
// Shapes are hidden from screen readers.
import { CARD, SHAPE, WRAP } from "../../../shell/desktop/skeleton-shapes";
import styles from "./skeleton.module.css";

/** The page box, the columns and the header, shared with the page (desktop-my-drops.tsx). */
export const MY_DROPS_LAYOUT = styles;

/** The list's shapes (the page's own loading state draws them under its real title). */
export function MyDropsListSkeleton() {
  return (
    <div aria-hidden="true" data-my-drops-loading="" className={styles.main}>
      <span className={`${SHAPE} ${styles.lineH2}`} />
      <span className={`${CARD} ${styles.liveCard}`} />
      <span className={`${SHAPE} ${styles.lineH2}`} />
      <span className={`${CARD} ${styles.rowCard}`} />
      <span className={`${CARD} ${styles.rowCard}`} />
    </div>
  );
}

/** The whole page's shape: the title and line, the list, the side column. */
export function MyDropsSkeleton() {
  return (
    <div data-desktop-skeleton="my-drops" aria-busy="true" className={styles.page}>
      <div className={`${WRAP} ${styles.cols}`}>
        <div className={styles.main}>
          <span aria-hidden="true" className={`${SHAPE} ${styles.lineTitle}`} />
          <span aria-hidden="true" className={`${SHAPE} ${styles.lineSub}`} />
          <MyDropsListSkeleton />
        </div>
        <div aria-hidden="true" className={styles.aside}>
          <span className={`${CARD} ${styles.sideHelp}`} />
        </div>
      </div>
    </div>
  );
}
