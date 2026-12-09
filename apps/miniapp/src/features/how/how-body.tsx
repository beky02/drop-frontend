"use client";

// How it works' content, the owner's new mix (9 Dec 2026, F101; the boards "Final · How it works (new mix)" and
// "Desktop · How it works"), the same on the phone page and the desktop chunk (plan D1): the 4 steps with the ladder as
// chips and the phases' resets as a coloured bar, the cost card ("Example: a phone drop": the climb chart, the numbers
// box, the refund line) and "Try it free first". Every number is `/config`'s `defaultDrop` in santim (rule 3,
// design-spec §2.13), the running totals `core-ts`'s; nothing on the boards' samples is a literal here.
import { cumulativeSpend, formatCountdown, type PhaseKind } from "@drop/core-ts";
import { toProblem, type ApiClient } from "@drop/api";
import { useFormatEtb, useT } from "@drop/i18n";
import { States } from "@drop/ui";
import { useId, type ReactNode } from "react";
import { GenericError } from "../../components/generic-error";
import { useDefaultDrop, type DefaultDrop } from "../../config/use-default-drop";
import { ShellLink } from "../../shell/shell-link";
import styles from "./how.module.css";

export type HowLayout = "phone" | "desk";

/** The clock bar's colour by phase kind (design-spec §2.5: keyed on `kind`, never the index; plan D4). Grey otherwise. */
const TONES: Partial<Record<PhaseKind, string>> = { HOT: "amber", FINAL: "orange", LAST: "red" };

/** The tallest bar (the last total) and the shortest, in px: the boards' 80 and 6 (phone), 120 and 7 (desktop). */
const BARS: Record<HowLayout, { tallest: number; shortest: number }> = {
  phone: { tallest: 80, shortest: 6 },
  desk: { tallest: 120, shortest: 7 },
};

export interface HowBodyProps {
  api: ApiClient;
  practiceReady: boolean;
  layout: HowLayout;
}

export function HowBody({ api, practiceReady, layout }: HowBodyProps) {
  const terms = useDefaultDrop(api);
  let body: ReactNode;
  // Terms already read stay on screen through a failed refetch (a resume offline): they change rarely (F34b Q2).
  if (terms.data) body = <Explained terms={terms.data} layout={layout} />;
  else if (terms.isPending) body = <Loading />;
  else {
    const retry = () => void terms.refetch();
    body = (
      <div>
        {toProblem(terms.error).code === "NETWORK" ? (
          <States state="offline" onRetry={retry} retryBusy={terms.isFetching} />
        ) : (
          <GenericError onRetry={retry} busy={terms.isFetching} />
        )}
      </div>
    );
  }
  return (
    <div data-how={layout} className={`${styles.body} ${layout === "desk" ? styles.desk : ""}`}>
      {body}
      {practiceReady ? <Practice /> : null}
    </div>
  );
}

/** An amount without its currency (the chips, the bars: "12", "+2"), whatever space follows "ETB". */
function useBare() {
  const etb = useFormatEtb();
  return (santim: number) => etb(santim).replace(/^ETB\s+/, "");
}

/** The first phase's reset in whole minutes ("It starts at 5 minutes"), else null: the line without a number (D3). */
function startMinutes(phases: DefaultDrop["phases"]): number | null {
  const first = phases[0]?.resetS;
  return first !== undefined && first > 0 && first % 60 === 0 ? first / 60 : null;
}

function Explained({ terms, layout }: { terms: DefaultDrop; layout: HowLayout }) {
  const t = useT("howItWorks");
  const etb = useFormatEtb();
  const bare = useBare();
  const { entryFeeSantim, ladderSantim, phases } = terms;
  const minutes = startMinutes(phases);
  return (
    <>
      <ol className={styles.steps}>
        <Step n={1} title={t("s1")} body={t("s1b", { entry: etb(entryFeeSantim) })} />
        <Step n={2} title={t("s2")} body={t("s2b", { maxBids: ladderSantim.length })}>
          <ul data-chips="" className={styles.chips}>
            {ladderSantim.map((fee, i) => (
              <li key={i} className={styles.chip}>
                {bare(fee)}
              </li>
            ))}
          </ul>
        </Step>
        <Step n={3} title={t("s3")} body={minutes === null ? t("s3bAny") : t("s3b", { minutes })}>
          {/* One column per phase, as many as the drop has (classes, never an inline style: the CSP). */}
          <ul data-phases="" className={styles.phases}>
            {phases.map((phase) => (
              <li key={phase.fromS} data-kind={phase.kind} className={styles.phase}>
                <span
                  aria-hidden="true"
                  data-tone={TONES[phase.kind]}
                  className={styles.phaseBar}
                />
                {formatCountdown(phase.resetS * 1000)}
              </li>
            ))}
          </ul>
        </Step>
        <Step n={4} title={t("s4")} body={t("s4b")} />
      </ol>
      <CostCard terms={terms} layout={layout} />
    </>
  );
}

function Step({
  n,
  title,
  body,
  children,
}: {
  n: number;
  title: string;
  body: string;
  children?: ReactNode;
}) {
  return (
    <li data-step={n} className={styles.step}>
      <span aria-hidden="true" className={styles.stepNo}>
        {n}
      </span>
      <span className={styles.stepText}>
        <b className={styles.stepTitle}>{title}</b>
        <span className={styles.stepBody}>{body}</span>
        {children}
      </span>
    </li>
  );
}

/**
 * "What a drop can cost you", the example: the entry, then the running total after each bid (`cumulativeSpend`), each
 * bar in proportion to the server's max (the last, mint); the numbers box (D10). The bars are drawn, not read: an
 * sr-only list says each one in words.
 */
function CostCard({ terms, layout }: { terms: DefaultDrop; layout: HowLayout }) {
  const t = useT("howItWorks");
  const etb = useFormatEtb();
  const bare = useBare();
  const id = useId();
  const { entryFeeSantim, ladderSantim, maxSpendSantim } = terms;
  const maxBids = ladderSantim.length;
  const spent = (bidsUsed: number) => cumulativeSpend({ bidsUsed, entryFeeSantim, ladderSantim });
  // The entry, then the running total after each bid; the last bar is the server's max, the one "most" the line and
  // the box show (F99 M2; equal to the last running total by contract).
  const totals = [entryFeeSantim, ...ladderSantim.map((_, i) => spent(i + 1))];
  const lastAt = totals.length - 1;
  totals[lastAt] = maxSpendSantim;
  const top = Math.max(maxSpendSantim, 1);
  // Every bid together: the cost of all of them less the entry (core-ts, integer santim).
  const bidsSantim = spent(maxBids) - entryFeeSantim;
  const { tallest, shortest } = BARS[layout];
  return (
    <section aria-labelledby={id} data-cost="" className={styles.cost}>
      <div className={styles.costHead}>
        <h2 id={id} className={styles.costTitle}>
          {t("costT")}
        </h2>
        <span className={styles.tag}>{t("costTag")}</span>
      </div>
      <p className={styles.costSub}>
        {t("costSub", { entry: etb(entryFeeSantim), maxBids, max: etb(maxSpendSantim) })}
      </p>
      <div className={styles.costRow}>
        <div aria-hidden="true" data-chart="" className={styles.bars}>
          {totals.map((total, i) => {
            const height = Math.max(shortest, Math.round((total / top) * tallest));
            const tone = i === 0 ? "entry" : i === lastAt ? "last" : undefined;
            return (
              <div key={i} data-bar={i} data-entry={i === 0 || undefined} className={styles.bar}>
                <b data-tone={tone} className={styles.barValue}>
                  {bare(total)}
                </b>
                {/* An SVG rect's height attribute, never a `style` (the CSP refuses style attributes). */}
                <svg
                  width="100%"
                  height={height}
                  focusable="false"
                  data-height={height}
                  className={styles.barShape}
                >
                  <rect
                    width="100%"
                    height={height}
                    rx={layout === "desk" ? 6 : 5}
                    data-last={i === lastAt || undefined}
                    className={styles.barRect}
                  />
                </svg>
                <span className={styles.barLabel}>
                  {i === 0 ? t("entryL") : `+${bare(ladderSantim[i - 1]!)}`}
                </span>
              </div>
            );
          })}
        </div>
        <dl data-numbers="" className={styles.numbers}>
          <Cost label={t("costEntry")} amount={etb(entryFeeSantim)} />
          <Cost label={t("costBids", { maxBids })} amount={etb(bidsSantim)} />
          <Cost label={t("costMaxThis")} amount={etb(maxSpendSantim)} strong />
        </dl>
      </div>
      <ol data-chart-text="" className="sr-only">
        <li>{t("srEntry", { total: etb(entryFeeSantim) })}</li>
        {ladderSantim.map((fee, i) => (
          <li key={i}>{t("srBid", { n: i + 1, fee: etb(fee), total: etb(totals[i + 1]!) })}</li>
        ))}
      </ol>
      <p className={styles.refund}>
        <ShieldIcon />
        {t("refund")}
      </p>
    </section>
  );
}

function Cost({
  label,
  amount,
  strong = false,
}: {
  label: string;
  amount: string;
  strong?: boolean;
}) {
  return (
    <div data-strong={strong || undefined} className={styles.numRow}>
      <dt>{label}</dt>
      <dd className={styles.numAmount}>{amount}</dd>
    </div>
  );
}

function Practice() {
  const t = useT("howItWorks");
  return (
    <div data-practice="" className={styles.practice}>
      <p className={styles.practiceText}>
        <b className={styles.practiceTitle}>{t("practiceT")}</b>
        {t("practiceB")}
      </p>
      <ShellLink href="/practice/" className={`${styles.practiceButton} focus-ring`}>
        <svg
          aria-hidden="true"
          width={14}
          height={14}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M8 5.5v13l11-6.5z" />
        </svg>
        {t("practice")}
      </ShellLink>
    </div>
  );
}

function Loading() {
  return (
    // The loaded page's shape: the steps, then the cost card (no numbers before the answer).
    <div aria-busy="true" data-info-loading="" className={styles.loading}>
      <div className={`${styles.skeleton} ${styles.skeletonSteps}`} />
      <div className={`${styles.skeleton} ${styles.skeletonCost}`} />
    </div>
  );
}

function ShieldIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={styles.refundIcon}
    >
      <path d="M12 3l8 3v6c0 4.5-3.4 8.2-8 9-4.6-.8-8-4.5-8-9V6z" />
      <path d="M8.5 12l2.5 2.5 4.5-5" />
    </svg>
  );
}
