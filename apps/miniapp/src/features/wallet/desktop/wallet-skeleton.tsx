"use client";

// The desktop Wallet page's shape before its content (F105; F98's pattern; no loading board, the board's blocks at their
// sizes): the title, the dark balance card's place, and the Transactions panel with its title, search, chips and rows.
// In the first load, not the desktop chunk: WalletLayout draws it by CSS from 1024 px before the width is known (the
// exported HTML) and as the chunk's holding; the chunk lays its page out in the same boxes and draws these shapes while
// its reads load, so nothing moves between moments. Shapes are hidden from screen readers.
import { CARD, SHAPE, WELL, WRAP } from "../../../shell/desktop/skeleton-shapes";
import styles from "./skeleton.module.css";

/** The page box under the top bar, the title, the two columns, the aside and the panel (the skeleton's and the page's). */
export const WALLET_BOX = {
  page: styles.page,
  title: styles.title,
  columns: styles.columns,
  aside: styles.aside,
  panel: styles.panel,
  panelHead: styles.panelHead,
} as const;

/** The dark balance card's place. */
export function BalanceShape() {
  return <span aria-hidden="true" className={`${WELL} ${styles.balanceShape}`} />;
}

/** Rows' shapes (the panel's list while it loads). */
export function RowShapes({ count = 6 }: { count?: number }) {
  return (
    <div aria-hidden="true" className={styles.rows}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={styles.row}>
          <span className={`${WELL} ${styles.tile}`} />
          <span className={styles.lines}>
            <span className={`${SHAPE} ${styles.lineL}`} />
            <span className={`${SHAPE} ${styles.lineS}`} />
          </span>
          <span className={`${SHAPE} ${styles.amountShape}`} />
        </div>
      ))}
    </div>
  );
}

/** The panel's shapes: its title, the search, the chips, then the rows. */
function PanelShapes() {
  return (
    <div aria-hidden="true" className={`${CARD} ${styles.panel}`}>
      <div className={styles.panelHead}>
        <span className={`${SHAPE} ${styles.lineTitle}`} />
        <span className={`${SHAPE} ${styles.searchShape}`} />
      </div>
      <div className={styles.chips}>
        {Array.from({ length: 4 }, (_, i) => (
          <span key={i} className={`${SHAPE} ${styles.chip}`} />
        ))}
      </div>
      <RowShapes />
    </div>
  );
}

/** Both columns as shapes (the page's own loading state draws them under its real title). */
export function WalletColumnsSkeleton() {
  return (
    <div aria-hidden="true" data-wallet-loading="" className={styles.columns}>
      <div className={styles.aside}>
        <BalanceShape />
      </div>
      <PanelShapes />
    </div>
  );
}

/** The whole page's shape: the title, then the columns. */
export function WalletSkeleton() {
  return (
    <div data-desktop-skeleton="wallet" aria-busy="true" className={styles.page}>
      <main className={WRAP}>
        <span aria-hidden="true" className={`${SHAPE} ${styles.titleShape}`} />
        <WalletColumnsSkeleton />
      </main>
    </div>
  );
}
