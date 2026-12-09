// The neutral top bar (F98 plan D5): from 1024 px on a desktop page, before the session has settled or the chrome's chunk
// is in. The bar's 76 px with the DROP mark where it stays, and grey pills where the nav and the right-hand controls go:
// neither a guest's Sign in nor a player's wallet before the server knows who this is. In the first load (the shell's),
// so the exported HTML draws it; the chrome's chunk draws the same one until the session settles. Decorative: hidden from
// screen readers (the page's own loading line speaks).
import { DropLogo } from "../../features/auth/components/drop-logo";
import { SHAPE } from "./skeleton-shapes";
import styles from "./skeleton.module.css";

export function BarSkeleton({ lined, className }: { lined: boolean; className?: string }) {
  return (
    <div
      aria-hidden="true"
      data-bar-skeleton=""
      data-lined={lined || undefined}
      className={`${styles.bar} ${className ?? ""}`}
    >
      <div className={`${styles.wrap} ${styles.barInner}`}>
        <DropLogo />
        <span className={styles.nav}>
          {[0, 1, 2, 3].map((n) => (
            <span key={n} className={`${SHAPE} ${styles.navItem}`} />
          ))}
        </span>
        <span className={styles.right}>
          <span className={`${SHAPE} ${styles.control}`} />
          <span className={`${SHAPE} ${styles.control}`} />
        </span>
      </div>
    </div>
  );
}
