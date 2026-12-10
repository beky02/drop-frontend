// The desktop live room's shape before its content (F106; F98's pattern; no loading board, the board's blocks at their
// sizes): the stage card, the bid log card, and the action column (banner, button, the two tiles, the ladder). In the
// first load, not the desktop chunk: the room's loading state draws it by CSS from 1024 px before the width is known
// (the exported HTML) and as the chunk's holding; the chunk lays its room out in the same boxes. Shapes are hidden from
// screen readers. Plain markup: no client code, no copy.
import { SHAPE, WELL, WRAP } from "../../../shell/desktop/skeleton-shapes";
import styles from "./skeleton.module.css";

/** The page box, the columns and the cards (the skeleton's and the room's). */
export const ROOM_BOX = {
  page: styles.page,
  columns: styles.columns,
  main: styles.main,
  stageCard: `${styles.card} ${styles.stageCard}`,
  stage: styles.stage,
  logCard: `${styles.card} ${styles.logCard}`,
  aside: `${styles.card} ${styles.aside}`,
} as const;

export function RoomSkeleton() {
  return (
    <div data-desktop-skeleton="live" aria-busy="true" className={styles.page}>
      <div className={WRAP}>
        <div aria-hidden="true" className={styles.columns}>
          <div className={styles.main}>
            <div className={ROOM_BOX.stageCard}>
              <span className={`${WELL} ${styles.stageShape}`} />
              <span className={`${SHAPE} ${styles.nameShape}`} />
              <span className={`${SHAPE} ${styles.lineShape}`} />
            </div>
            <div className={ROOM_BOX.logCard}>
              <span className={`${SHAPE} ${styles.logTitle}`} />
              <div className={styles.rows}>
                {Array.from({ length: 3 }, (_, i) => (
                  <div key={i} className={styles.row}>
                    <span className={`${SHAPE} ${styles.dot}`} />
                    <span className={`${SHAPE} ${styles.rowLine}`} />
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className={ROOM_BOX.aside}>
            <span className={`${SHAPE} ${styles.banner}`} />
            <span className={`${WELL} ${styles.button}`} />
            <div className={styles.tiles}>
              <span className={`${SHAPE} ${styles.tile}`} />
              <span className={`${SHAPE} ${styles.tile}`} />
            </div>
            <div className={styles.ladder}>
              {Array.from({ length: 10 }, (_, i) => (
                <span key={i} className={`${SHAPE} ${styles.cell}`} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
