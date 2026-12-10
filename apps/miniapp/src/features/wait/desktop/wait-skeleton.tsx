"use client";

// The desktop waiting room's shape before its content (F107; F98's pattern; no loading board, the board's blocks at their
// sizes): the stage card with its stage, the name and the keep-open line, and the aside's three cards and its button. In
// the first load, not the desktop chunk: the waiting room draws it by CSS from 1024 px before the width is known (the
// exported HTML), as the chunk's holding and on the way to the live room. Shapes are hidden from screen readers; the
// page's h1 is there for them (F98's skeletons).
import { useT } from "@drop/i18n";
import { CARD, SHAPE, WELL, WRAP } from "../../../shell/desktop/skeleton-shapes";
import styles from "./skeleton.module.css";

/** The page box under the top bar, the columns, the stage column and the aside (the skeleton's and the page's). */
export const WAIT_BOX = {
  page: styles.page,
  columns: styles.columns,
  main: styles.main,
  aside: styles.aside,
} as const;

function CardShape({ lines }: { lines: number }) {
  return (
    <div className={`${CARD} ${styles.card}`}>
      <span className={`${SHAPE} ${styles.lineM}`} />
      {Array.from({ length: lines }, (_, i) => (
        <span key={i} className={`${SHAPE} ${i % 2 ? styles.lineS : styles.lineL}`} />
      ))}
    </div>
  );
}

/** `title`: the page's h1 for screen readers (the waiting room's; the live room's on the way to it). */
export function WaitSkeleton({ title }: { title?: string }) {
  const t = useT("waitingRoom");
  return (
    <div data-desktop-skeleton="wait" aria-busy="true" className={styles.page}>
      <h1 className="sr-only">{title ?? t("title")}</h1>
      <div aria-hidden="true" className={`${WRAP} ${styles.columns}`}>
        <div className={styles.main}>
          <div className={`${CARD} ${styles.stageCard}`}>
            <span className={`${WELL} ${styles.stage}`} />
            <div className={styles.info}>
              <span className={styles.lines}>
                <span className={`${SHAPE} ${styles.lineL}`} />
                <span className={`${SHAPE} ${styles.lineM}`} />
              </span>
              <span className={`${SHAPE} ${styles.price}`} />
            </div>
            <span className={`${WELL} ${styles.keep}`} />
          </div>
        </div>
        <div className={styles.aside}>
          <CardShape lines={2} />
          <CardShape lines={3} />
          <CardShape lines={4} />
          <span className={`${WELL} ${styles.button}`} />
        </div>
      </div>
    </div>
  );
}
