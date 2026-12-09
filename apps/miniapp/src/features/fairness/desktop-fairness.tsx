"use client";

// Fairness on desktop (F99; the owner's board "Desktop · Fairness", 1440 px, from 1024 px), in the help pages' layout:
// the six rules, two across, and "See a real bid log ›". The spending cap's numbers are `/config` `defaultDrop`'s (a
// skeleton while it's read, left out without an answer: no number without its source); "Limits you control" only with
// `flags.saferPlay` (phase 1 hides safer play, design-spec §2.10). The link opens the latest winner's public result,
// from `/winners`' first page (Home's read and lifetime), and shows only once there is one (plan D5).
import { winnersQuery, type ApiClient } from "@drop/api";
import { useFormatEtb, useT } from "@drop/i18n";
import { useQuery } from "@tanstack/react-query";
import { useConfig } from "../../config/use-config";
import { useDefaultDrop } from "../../config/use-default-drop";
import { dropHref } from "../../lib/links";
import { ShellLink } from "../../shell/shell-link";
import { InfoHead, InfoLayout } from "../info-desktop/info-layout";
import styles from "../info-desktop/info.module.css";

/** The board's rules, in its order (`fairness.desk.rules.N`): 3 is the spending cap, 4 the limits. */
const RULES = ["0", "1", "2", "3", "4", "5"] as const;
/** "DROP never bids": the phone's approved pledge as its line, not the board's "No staff, no bots, no fake players" (no
 * staff blocklist is enforced at join: drop-backend's PM, 8 Dec 2026). */
const PLEDGE = "1";
const CAP = "3";
const LIMITS = "4";

export function DesktopFairness({ api }: { api: ApiClient }) {
  return (
    <InfoLayout page="fair">
      <Article api={api} />
    </InfoLayout>
  );
}

function Article({ api }: { api: ApiClient }) {
  const t = useT("fairness");
  const etb = useFormatEtb();
  const { flags } = useConfig(api);
  const terms = useDefaultDrop(api);
  const winners = useQuery(winnersQuery(api));
  const latest = winners.data?.items[0];
  const resultHref = latest
    ? dropHref("/drop/result", { id: latest.dropId, code: latest.code })
    : null;
  const shown = RULES.filter(
    (rule) =>
      (rule !== LIMITS || flags.saferPlay) && (rule !== CAP || terms.data || terms.isPending),
  );
  return (
    <>
      <InfoHead title={t("title")} intro={t("desk.intro")} />
      <ul className={styles.grid}>
        {shown.map((rule) => (
          <li key={rule} data-rule={rule} className={`${styles.card} ${styles.rule}`}>
            <span aria-hidden="true" className={styles.ruleIcon}>
              <ShieldIcon />
            </span>
            <span className="min-w-0">
              <b className={styles.ruleTitle}>{t(`desk.rules.${rule}.k`)}</b>
              {rule === PLEDGE ? (
                <span className={styles.ruleBody}>{t("pledgeBody")}</span>
              ) : rule !== CAP ? (
                <span className={styles.ruleBody}>{t(`desk.rules.${rule}.v`)}</span>
              ) : terms.data ? (
                <span className={styles.ruleBody}>
                  {t("desk.rules.3.v", {
                    maxBids: terms.data.ladderSantim.length,
                    max: etb(terms.data.maxSpendSantim),
                  })}
                </span>
              ) : (
                <span aria-busy="true" className={styles.ruleBody}>
                  <span className={styles.skeletonLine} />
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
      {resultHref ? (
        <ShellLink href={resultHref as `/${string}`} className={`${styles.logLink} focus-ring`}>
          {t("desk.logCta")}
          <span aria-hidden="true">&nbsp;›</span>
        </ShellLink>
      ) : null}
    </>
  );
}

function ShieldIcon() {
  return (
    <svg
      width={20}
      height={20}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 3l8 3v6c0 4.5-3.4 8.2-8 9-4.6-.8-8-4.5-8-9V6z" />
      <path d="M8.5 12l2.5 2.5 4.5-5" />
    </svg>
  );
}
