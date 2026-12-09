"use client";

// The Winner page's desktop shape before its content (F103; F98's pattern; no loading board, the board's blocks at their
// sizes): the breadcrumb, the prize and winner panels, the bid log and the fairness card. In the first load, not the
// desktop chunk: WinnerScreen draws it by CSS from 1024 px before the width is known (the exported HTML) and as the
// chunk's holding; the chunk draws the same panels while the drop and its result load, so nothing moves between
// moments. Shapes are hidden from screen readers.
import { CARD, SHAPE, WELL, WRAP } from "../../../shell/desktop/skeleton-shapes";
import styles from "./skeleton.module.css";

/** The page box under the top bar (the skeleton's and the page's). */
export const WINNER_PAGE = styles.page;
/** The row of the prize and the winner panels. */
export const WINNER_TOP = styles.top;
/** The row of the bid log and the fairness card. */
export const WINNER_MID = styles.mid;

/** The two rows of panels as shapes (the page's own loading state draws them under its real breadcrumb). */
export function WinnerPanelsSkeleton() {
  return (
    <div aria-hidden="true" data-winner-loading="">
      <div className={styles.top}>
        <div className={`${CARD} ${styles.prize}`}>
          <span className={`${WELL} ${styles.stage}`} />
          <span className={`${SHAPE} ${styles.lineL}`} />
          <span className={`${SHAPE} ${styles.lineM}`} />
        </div>
        <div className={`${CARD} ${styles.panel}`}>
          <span className={`${SHAPE} ${styles.lineS}`} />
          <span className={`${SHAPE} ${styles.lineL}`} />
          <span className={`${WELL} ${styles.tiles}`} />
          <span className={`${SHAPE} ${styles.lineM}`} />
          <span className={`${WELL} ${styles.tiles}`} />
        </div>
      </div>
      <div className={styles.mid}>
        <div className={`${CARD} ${styles.log}`}>
          <span className={`${SHAPE} ${styles.lineL}`} />
          <span className={`${SHAPE} ${styles.lineM}`} />
          <span className={`${WELL} ${styles.block}`} />
        </div>
        <div className={`${CARD} ${styles.side}`}>
          <span className={`${SHAPE} ${styles.lineL}`} />
          <span className={`${SHAPE} ${styles.lineM}`} />
          <span className={`${SHAPE} ${styles.lineM}`} />
        </div>
      </div>
    </div>
  );
}

/** The whole page's shape: the breadcrumb, then the panels. */
export function WinnerSkeleton() {
  return (
    <div data-desktop-skeleton="winner" aria-busy="true" className={styles.page}>
      <div className={WRAP}>
        <span aria-hidden="true" className={`${SHAPE} ${styles.crumb}`} />
        <WinnerPanelsSkeleton />
      </div>
    </div>
  );
}
