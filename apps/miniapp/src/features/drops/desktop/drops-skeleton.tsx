"use client";

// All drops' desktop skeleton (F98; no loading board: the PM's call, F94's board's blocks at the same sizes, plan D1,
// D4): the title, the 280 px sidebar (the filter card and the trust card) and the main column (two big cards, a row of
// tiles). In the first load, not the desktop chunk: DropsScreen draws it by CSS from 1024 px before the width is known
// (the exported HTML) and as the chunk's holding; the chunk draws its sidebar and main parts while the lists load, so
// nothing moves between moments. Shapes are hidden from screen readers; the slow note is the one polite line (plan D9).
import { useT } from "@drop/i18n";
import { SlowNote } from "../../../shell/desktop/skeleton-parts";
import { CARD, PAGE, SHAPE, WELL, WRAP } from "../../../shell/desktop/skeleton-shapes";
import styles from "./skeleton.module.css";

/** The sidebar's filter and trust cards while the lists load (the third card, Your drops or Looking is free, is real). */
export function SidebarSkeleton() {
  return (
    <>
      <span aria-hidden="true" data-sidebar-skeleton="" className={`${CARD} ${styles.filters}`}>
        <span className={`${SHAPE} ${styles.showLabel}`} />
        {[0, 1, 2, 3, 4].map((n) => (
          <span key={n} className={styles.filterRow}>
            <span className={`${SHAPE} ${styles.filterName}`} />
            <span className={`${SHAPE} ${styles.filterCount}`} />
          </span>
        ))}
      </span>
      <span aria-hidden="true" className={`${CARD} ${styles.trust}`}>
        <span className={`${WELL} ${styles.shield}`} />
        <span className={styles.trustLines}>
          <span className={`${SHAPE} ${styles.trustLine}`} />
          <span className={`${SHAPE} ${styles.trustLine}`} />
          <span className={`${SHAPE} ${styles.trustLine}`} />
        </span>
      </span>
    </>
  );
}

function BigSkeleton() {
  return (
    <span aria-hidden="true" data-big-skeleton="" className={`${CARD} ${styles.big}`}>
      <span className={`${WELL} ${styles.bigStage}`} />
      <span className={styles.bigName}>
        <span className={`${SHAPE} ${styles.bigNameBar}`} />
        <span className={`${SHAPE} ${styles.bigPrice}`} />
      </span>
      <span className={`${SHAPE} ${styles.bigLine}`} />
      <span className={`${WELL} ${styles.bigButton}`} />
    </span>
  );
}

function TileSkeleton() {
  return (
    <span aria-hidden="true" className={`${CARD} ${styles.tile}`}>
      <span className={`${WELL} ${styles.tileStage}`} />
      <span className={`${SHAPE} ${styles.tileName}`} />
      <span className={`${SHAPE} ${styles.tilePrice}`} />
      <span className={`${SHAPE} ${styles.tileLine}`} />
    </span>
  );
}

/**
 * The main column while the lists load: the first heading's row (the slow note at its end, where the date goes), two big
 * cards side by side, then a heading and a row of tiles (4, or 3 under 1200 px).
 */
export function MainSkeleton({ slow }: { slow?: boolean }) {
  return (
    <div data-main-skeleton="">
      <div className={styles.heading}>
        <span aria-hidden="true" className={`${SHAPE} ${styles.headingBar}`} />
        <SlowNote slow={slow} />
      </div>
      <div aria-busy="true">
        <span className={styles.bigs}>
          <BigSkeleton />
          <BigSkeleton />
        </span>
        <span className={`${styles.heading} ${styles.tilesHeading}`}>
          <span aria-hidden="true" className={`${SHAPE} ${styles.headingBar}`} />
        </span>
        <span className={styles.tiles}>
          {[0, 1, 2, 3].map((n) => (
            <TileSkeleton key={n} />
          ))}
        </span>
      </div>
    </div>
  );
}

/** The whole page (F94's board): the title, the sidebar's cards, the main column. */
export function DropsSkeleton({ slow }: { slow?: boolean }) {
  const common = useT("common");
  return (
    <div data-desktop-skeleton="drops" className={PAGE}>
      <main className={WRAP}>
        <div className={styles.head}>
          <h1 className={styles.title}>{common("navDrops")}</h1>
        </div>
        <div className={styles.layout}>
          <div className={styles.sidebar}>
            <SidebarSkeleton />
          </div>
          <div className={styles.main}>
            <MainSkeleton slow={slow} />
          </div>
        </div>
      </main>
    </div>
  );
}
