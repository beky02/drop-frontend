"use client";

// The desktop claim pages' shape before their content (F109; F98's pattern; no loading board, the boards' blocks at their
// sizes): the breadcrumb and the title, then `/claim`'s form card beside the prize and the steps, `/claim/called`'s
// centred card, `/claim/status`'s timeline card beside the photo card. In the first load, not the desktop chunk: the claim
// pages draw it by CSS from 1024 px before the width is known (the exported HTML), while their reads are on their way and
// as the chunk's holding. Shapes are hidden from screen readers; the page's h1 is there for them (F98's skeletons).
import { useT } from "@drop/i18n";
import { CARD, SHAPE, WELL, WRAP } from "../../../shell/desktop/skeleton-shapes";
import type { ClaimPath } from "../claim-view";
import styles from "./skeleton.module.css";

/** The page box under the top bar, the heading, the columns and the centred card (the skeleton's and the page's). */
export const CLAIM_BOX = {
  page: styles.page,
  pageCentred: `${styles.page} ${styles.pageCentred}`,
  crumb: styles.crumb,
  title: styles.title,
  columns: styles.columns,
  main: styles.main,
  aside: styles.aside,
  centred: styles.centred,
  centredCard: styles.centredCard,
} as const;

export function ClaimSkeleton({ path }: { path: ClaimPath }) {
  const confirm = useT("claimConfirm");
  const called = useT("claimCallBack");
  const status = useT("claimStatus");
  if (path === "/claim/called") {
    return (
      <div data-desktop-skeleton="claim" aria-busy="true" className={CLAIM_BOX.pageCentred}>
        <h1 className="sr-only">{called("title")}</h1>
        <div aria-hidden="true" className={`${WRAP} ${styles.centred}`}>
          <div className={`${CARD} ${styles.centredCard} ${styles.calledCard}`}>
            <span className={`${WELL} ${styles.circle}`} />
            <span className={`${SHAPE} ${styles.lineXl}`} />
            <span className={`${SHAPE} ${styles.lineL}`} />
            <span className={`${SHAPE} ${styles.lineM}`} />
            <span className={styles.tiles}>
              <span className={`${WELL} ${styles.stepTile}`} />
              <span className={`${WELL} ${styles.stepTile}`} />
              <span className={`${WELL} ${styles.stepTile}`} />
            </span>
            <span className={styles.buttons}>
              <span className={`${WELL} ${styles.buttonHalf}`} />
              <span className={`${WELL} ${styles.buttonHalf}`} />
            </span>
          </div>
        </div>
      </div>
    );
  }
  const onStatus = path === "/claim/status";
  return (
    <div data-desktop-skeleton="claim" aria-busy="true" className={CLAIM_BOX.page}>
      <h1 className="sr-only">{onStatus ? status("title") : confirm("title")}</h1>
      <div aria-hidden="true" className={WRAP}>
        <span className={`${SHAPE} ${styles.crumbShape}`} />
        <span className={`${SHAPE} ${styles.titleShape}`} />
        <div className={styles.columns}>
          <div className={styles.main}>
            {onStatus ? (
              <div className={`${CARD} ${styles.mainCard}`}>
                <span className={styles.headRow}>
                  <span className={`${WELL} ${styles.tile}`} />
                  <span className={styles.headText}>
                    <span className={`${SHAPE} ${styles.lineXl}`} />
                    <span className={`${SHAPE} ${styles.lineM}`} />
                  </span>
                </span>
                {[0, 1, 2, 3].map((row) => (
                  <span key={row} className={styles.stepRow}>
                    <span className={`${SHAPE} ${styles.mark}`} />
                    <span className={`${SHAPE} ${styles.lineM}`} />
                  </span>
                ))}
              </div>
            ) : (
              <div className={`${CARD} ${styles.mainCard}`}>
                <span className={`${SHAPE} ${styles.lineXl}`} />
                <span className={`${SHAPE} ${styles.lineL}`} />
                <span className={styles.fields}>
                  <span className={`${WELL} ${styles.field}`} />
                  <span className={`${WELL} ${styles.field}`} />
                </span>
                <span className={`${WELL} ${styles.button}`} />
              </div>
            )}
          </div>
          <div className={styles.aside}>
            {onStatus ? (
              <>
                <div className={`${CARD} ${styles.asideCard}`}>
                  <span className={`${SHAPE} ${styles.lineL}`} />
                  <span className={`${SHAPE} ${styles.lineM}`} />
                </div>
              </>
            ) : (
              <>
                <div className={`${CARD} ${styles.prizeCard}`}>
                  <span className={`${WELL} ${styles.prizePhoto}`} />
                  <span className={styles.prizeText}>
                    <span className={`${SHAPE} ${styles.tag}`} />
                    <span className={`${SHAPE} ${styles.lineL}`} />
                    <span className={`${SHAPE} ${styles.lineM}`} />
                  </span>
                </div>
                <div className={`${CARD} ${styles.asideCard}`}>
                  <span className={`${SHAPE} ${styles.lineS}`} />
                  <span className={`${SHAPE} ${styles.lineL}`} />
                  <span className={`${SHAPE} ${styles.lineL}`} />
                  <span className={`${SHAPE} ${styles.lineL}`} />
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
