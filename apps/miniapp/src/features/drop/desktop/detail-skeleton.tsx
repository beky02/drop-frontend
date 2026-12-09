"use client";

// The drop page's desktop skeleton (F98; no loading board: the PM's call, F95's board's blocks at the same sizes, plan
// D1, D4): the breadcrumb, the 680 px column (the gallery with its thumbnails, About the prize) and the panel (the name,
// the prize, the when box, the cost tiles, the button). In the first load, not the desktop chunk: Detail draws it by CSS
// from 1024 px while the drop is read and before the width is known (the exported HTML), and as the chunk's holding.
// Shapes are hidden from screen readers; the slow note is the one polite line (plan D9).
import { useT } from "@drop/i18n";
import { SlowNote } from "../../../shell/desktop/skeleton-parts";
import { CARD, PAGE, SHAPE, WELL, WRAP } from "../../../shell/desktop/skeleton-shapes";
import styles from "./skeleton.module.css";

export function DetailSkeleton({ slow }: { slow?: boolean }) {
  const detail = useT("detail");
  return (
    <div data-desktop-skeleton="drop" className={`${PAGE} ${styles.page}`}>
      <main className={WRAP}>
        <h1 className="sr-only">{detail("title")}</h1>
        <div className={styles.crumb}>
          <span aria-hidden="true" className={`${SHAPE} ${styles.crumbBar}`} />
          <SlowNote slow={slow} />
        </div>
        <div aria-busy="true" className={styles.columns}>
          <span className={styles.main}>
            <span
              aria-hidden="true"
              data-gallery-skeleton=""
              className={`${CARD} ${styles.gallery}`}
            >
              <span className={`${WELL} ${styles.stage}`} />
              <span className={styles.thumbs}>
                {[0, 1, 2, 3].map((n) => (
                  <span key={n} className={`${WELL} ${styles.thumb}`} />
                ))}
              </span>
            </span>
            <span aria-hidden="true" className={`${CARD} ${styles.about}`}>
              <span className={`${SHAPE} ${styles.h2}`} />
              <span className={`${SHAPE} ${styles.line}`} />
              <span className={`${SHAPE} ${styles.line}`} />
              <span className={`${SHAPE} ${styles.line}`} />
              <span className={styles.facts}>
                {[0, 1, 2, 3].map((n) => (
                  <span key={n} className={`${SHAPE} ${styles.fact}`} />
                ))}
              </span>
            </span>
          </span>
          <span className={styles.aside}>
            <span aria-hidden="true" data-panel-skeleton="" className={`${CARD} ${styles.panel}`}>
              <span className={`${SHAPE} ${styles.name}`} />
              <span className={`${SHAPE} ${styles.label}`} />
              <span className={`${SHAPE} ${styles.prize}`} />
              <span className={styles.when}>
                <span className={`${SHAPE} ${styles.whenHead}`} />
                <span className={styles.boxes}>
                  {[0, 1, 2, 3].map((n) => (
                    <span key={n} className={styles.box} />
                  ))}
                </span>
                <span className={`${SHAPE} ${styles.whenLine}`} />
              </span>
              <span className={styles.costs}>
                {[0, 1, 2].map((n) => (
                  <span key={n} className={`${SHAPE} ${styles.cost}`} />
                ))}
              </span>
              <span className={`${WELL} ${styles.cta}`} />
            </span>
          </span>
        </div>
      </main>
    </div>
  );
}
