"use client";

// Your account's desktop shape before its content (F104; F98's pattern; no loading board, the board's blocks at their
// sizes): the title, the profile strip and the three columns of groups. In the first load, not the desktop chunk: the
// page draws it by CSS from 1024 px before the width is known (the exported HTML) and as the chunk's holding; the chunk
// draws the same strip and columns under its real title while `/me` is out, so nothing moves. Shapes are hidden from
// screen readers.
import { CARD, SHAPE, WRAP } from "../../../shell/desktop/skeleton-shapes";
import styles from "./skeleton.module.css";

/** The page box, the title, the strip and the columns, shared with the page (desktop-me.tsx). */
export const ME_LAYOUT = styles;

/** The strip's and the columns' shapes (the page's own loading state draws them under its real title). */
export function MeBodySkeleton() {
  return (
    <div aria-hidden="true" data-me-loading="">
      <span className={`${CARD} ${styles.strip} ${styles.stripShape} block`} />
      <div className={styles.cols}>
        {[0, 1, 2].map((column) => (
          <div key={column} className={styles.col}>
            <span className={`${CARD} ${styles.groupShape}`} />
            <span className={`${CARD} ${styles.groupShapeShort}`} />
          </div>
        ))}
      </div>
    </div>
  );
}

/** The whole page's shape: the title, then the strip and the columns. */
export function MeSkeleton() {
  return (
    <div data-desktop-skeleton="me" aria-busy="true" className={styles.page}>
      <div className={WRAP}>
        <span aria-hidden="true" className={`${SHAPE} ${styles.lineTitle} block`} />
        <MeBodySkeleton />
      </div>
    </div>
  );
}
