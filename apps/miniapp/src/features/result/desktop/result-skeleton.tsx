"use client";

// The desktop result's shape before its content (F107; F98's pattern; no loading board, the boards' blocks at their
// sizes): the outcome card (the photo, the tag, the title, the tiles) and the aside's card and buttons. In the first
// load, not the desktop chunk: the result draws it by CSS from 1024 px before the width is known (the exported HTML),
// while its reads are on their way and as the chunk's holding. Shapes are hidden from screen readers; the page's h1 is
// there for them (F98's skeletons).
import { useT } from "@drop/i18n";
import { CARD, SHAPE, WELL, WRAP } from "../../../shell/desktop/skeleton-shapes";
import styles from "./skeleton.module.css";

/** The page box under the top bar, the columns, the outcome column and the aside (the skeleton's and the page's). */
export const RESULT_BOX = {
  page: styles.page,
  columns: styles.columns,
  main: styles.main,
  aside: styles.aside,
  /** With `aside`: the didn't-win board's 360 px aside at every width. */
  asideNarrow: styles.asideNarrow,
} as const;

export function ResultSkeleton() {
  const t = useT("result");
  return (
    <div data-desktop-skeleton="result" aria-busy="true" className={styles.page}>
      <h1 className="sr-only">{t("title")}</h1>
      <div aria-hidden="true" className={`${WRAP} ${styles.columns}`}>
        <div className={styles.main}>
          <div className={`${CARD} ${styles.outcome}`}>
            <span className={`${WELL} ${styles.photo}`} />
            <div className={styles.text}>
              <span className={`${SHAPE} ${styles.tag}`} />
              <span className={`${SHAPE} ${styles.title}`} />
              <span className={`${SHAPE} ${styles.lineL}`} />
              <span className={styles.tiles}>
                <span className={`${WELL} ${styles.tile}`} />
                <span className={`${WELL} ${styles.tile}`} />
                <span className={`${WELL} ${styles.tile}`} />
              </span>
            </div>
          </div>
        </div>
        <div className={styles.aside}>
          <div className={`${CARD} ${styles.card}`}>
            <span className={`${SHAPE} ${styles.lineM}`} />
            <span className={`${SHAPE} ${styles.lineL}`} />
            <span className={`${SHAPE} ${styles.lineS}`} />
            <span className={`${SHAPE} ${styles.lineL}`} />
          </div>
          <span className={`${WELL} ${styles.button}`} />
          <span className={`${WELL} ${styles.button}`} />
        </div>
      </div>
    </div>
  );
}
