// What happens next (F109; the boards' three steps on `/claim` and `/claim/called`, phone and desktop): the call within
// 24 hours, the delivery agreed (free), the ID shown at hand-over. The owner's delivery wording (10 Dec 2026: "Yes, use
// it"), in `claimCallBack` (both claim namespaces are on every claim page). The first step's number is the dark one.
import { useT } from "@drop/i18n";
import styles from "../claim.module.css";

/** The three steps, title and line, in order (the desktop chunk lays them out its own way). */
export function useClaimSteps(): readonly { title: string; line: string }[] {
  const t = useT("claimCallBack");
  return [
    { title: t("s1"), line: t("s1b") },
    { title: t("s2"), line: t("s2b") },
    { title: t("s3"), line: t("s3b") },
  ];
}

/** The phone's card: on `/claim` with its title "What happens next", on `/claim/called` without one. */
export function NextSteps({ titled, className = "" }: { titled: boolean; className?: string }) {
  const confirm = useT("claimConfirm");
  const steps = useClaimSteps();
  return (
    <section
      aria-label={titled ? undefined : confirm("nextH")}
      className={`${styles.card} ${styles.steps} ${className}`}
    >
      {titled ? <h3 className={styles.stepsTitle}>{confirm("nextH")}</h3> : null}
      <ol className={styles.stepList}>
        {steps.map((step, index) => (
          <li key={index} className={styles.step}>
            <span
              aria-hidden="true"
              className={`${styles.num} ${index === 0 ? styles.numFirst : ""}`}
            >
              {index + 1}
            </span>
            <span className={styles.stepText}>
              <b className={styles.stepTitle}>{step.title}</b>
              <span className={styles.stepLine}>{step.line}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
