"use client";

// How it works on desktop (F99; the owner's board "Desktop · How it works", 1440 px, from 1024 px), in the help pages'
// layout: the 4 step cards, the cost chart "What it can cost you, at most" and "Try it free first". Every number is
// `/config`'s `defaultDrop` in santim (rule 3, design-spec §2.13), the running totals `core-ts`'s; nothing on the board's
// samples is a literal here (plan D4). Phase 1 wins over the board: its telebirr line only while `flags.topup` is on.
import { cumulativeSpend, formatCountdown } from "@drop/core-ts";
import { toProblem, type ApiClient } from "@drop/api";
import { useFormatEtb, useT } from "@drop/i18n";
import { States } from "@drop/ui";
import { useId, type ReactNode } from "react";
import { GenericError } from "../../components/generic-error";
import { useConfig } from "../../config/use-config";
import { useDefaultDrop, type DefaultDrop } from "../../config/use-default-drop";
import { ShellLink } from "../../shell/shell-link";
import { InfoHead, InfoLayout } from "../info-desktop/info-layout";
import styles from "../info-desktop/info.module.css";

/** The tallest bar (the last total), and the shortest any bar is drawn, in px (the board: 168 = 150 px). */
const TALLEST = 150;
const SHORTEST = 6;
/** The phases the phone draws in red (design-spec §2.5): FINAL and LAST, by kind. */
const RED_PHASES: ReadonlySet<string> = new Set(["FINAL", "LAST"]);

export interface DesktopHowProps {
  api: ApiClient;
  practiceReady: boolean;
}

export function DesktopHow(props: DesktopHowProps) {
  return (
    <InfoLayout page="how">
      <Article {...props} />
    </InfoLayout>
  );
}

function Article({ api, practiceReady }: DesktopHowProps) {
  const t = useT("howItWorks");
  const terms = useDefaultDrop(api);
  // The same `/config` read (one query): its flags only.
  const { flags } = useConfig(api);
  let body: ReactNode;
  // Terms already read stay through a failed refetch (the phone page's rule).
  if (terms.data) body = <Explained terms={terms.data} topup={flags.topup} />;
  else if (terms.isPending) body = <Loading />;
  else {
    const retry = () => void terms.refetch();
    body = (
      <div className={styles.state}>
        {toProblem(terms.error).code === "NETWORK" ? (
          <States state="offline" onRetry={retry} retryBusy={terms.isFetching} />
        ) : (
          <GenericError onRetry={retry} busy={terms.isFetching} />
        )}
      </div>
    );
  }
  return (
    <>
      <InfoHead title={t("desk.title")} intro={t("desk.intro")} />
      {body}
      {practiceReady ? <Practice /> : null}
    </>
  );
}

function Explained({ terms, topup }: { terms: DefaultDrop; topup: boolean }) {
  const t = useT("howItWorks");
  const etb = useFormatEtb();
  const { entryFeeSantim, ladderSantim, phases } = terms;
  const bare = useBare();
  const maxBids = ladderSantim.length;
  const hot = phases.find((phase) => phase.kind === "HOT");
  const last = phases.at(-1);
  // The board's lines when the terms can say them (plan D4); else the phone's approved line and its row.
  const rungs = maxBids > 1;
  const resets = hot !== undefined && last !== undefined && last !== hot;
  return (
    <>
      <ol className={styles.grid}>
        <Step
          n={1}
          title={t("desk.s1", { entry: etb(entryFeeSantim) })}
          body={topup ? t("desk.s1bTopup") : t("s1b")}
        />
        <Step
          n={2}
          title={t("desk.s2")}
          body={
            rungs
              ? t("desk.s2b", {
                  first: etb(ladderSantim[0]!),
                  rest: ladderSantim.slice(1, 4).map(bare).join(t("desk.sep")),
                  maxBids,
                })
              : t("s2b", { maxBids: String(maxBids) })
          }
        >
          {rungs ? null : (
            <ul data-chips="" className={styles.chips}>
              {ladderSantim.map((fee, i) => (
                <li key={i} className={styles.chip}>
                  {bare(fee)}
                </li>
              ))}
            </ul>
          )}
        </Step>
        <Step
          n={3}
          title={t("desk.s3")}
          body={
            resets
              ? t("desk.s3b", {
                  hot: formatCountdown(hot.resetS * 1000),
                  final: formatCountdown(last.resetS * 1000),
                })
              : t("s3b")
          }
        >
          {resets ? null : (
            <ul data-phases="" className={styles.phases}>
              {phases.map((phase) => (
                <li key={phase.fromS} data-kind={phase.kind}>
                  <span
                    aria-hidden="true"
                    data-red={RED_PHASES.has(phase.kind) || undefined}
                    className={styles.phaseBar}
                  />
                  {formatCountdown(phase.resetS * 1000)}
                </li>
              ))}
            </ul>
          )}
        </Step>
        <Step n={4} title={t("desk.s4")} body={t("s4b")} />
      </ol>
      <CostChart terms={terms} />
    </>
  );
}

/** An amount without its currency (the board's bar values and fees: "12", "+2"), whatever space follows "ETB". */
function useBare() {
  const etb = useFormatEtb();
  return (santim: number) => etb(santim).replace(/^ETB\s+/, "");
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
    <li data-step={n} className={styles.card}>
      <span aria-hidden="true" className={styles.stepNo}>
        {n}
      </span>
      <b className={styles.stepTitle}>{title}</b>
      <p className={styles.stepBody}>{body}</p>
      {children}
    </li>
  );
}

/**
 * "What it can cost you, at most": the entry, then the running total after each bid (`cumulativeSpend`), each bar's
 * height in proportion to the last, the last mint. The bars are drawn, not read: an sr-only list says each one in words.
 */
export function CostChart({ terms }: { terms: DefaultDrop }) {
  const t = useT("howItWorks");
  const etb = useFormatEtb();
  const bare = useBare();
  const id = useId();
  const { entryFeeSantim, ladderSantim, maxSpendSantim } = terms;
  const totals = [
    entryFeeSantim,
    ...ladderSantim.map((_, i) =>
      cumulativeSpend({ bidsUsed: i + 1, entryFeeSantim, ladderSantim }),
    ),
  ];
  const top = Math.max(totals[totals.length - 1]!, 1);
  const lastAt = totals.length - 1;
  return (
    <section aria-labelledby={id} className={`${styles.card} ${styles.chartCard}`}>
      <h2 id={id} className={styles.h2}>
        {t("desk.ladderT")}
      </h2>
      <p className={styles.sub}>
        {t("desk.ladderSub", {
          entry: etb(entryFeeSantim),
          maxBids: ladderSantim.length,
          max: etb(maxSpendSantim),
        })}
      </p>
      <div aria-hidden="true" data-chart="" className={styles.bars}>
        {totals.map((total, i) => {
          const height = Math.max(SHORTEST, Math.round((total / top) * TALLEST));
          const entry = i === 0;
          const last = i === lastAt;
          return (
            <div key={i} data-bar={i} className={styles.bar}>
              <b
                data-entry={entry || undefined}
                data-last={last || undefined}
                className={styles.barValue}
              >
                {entry ? etb(total) : bare(total)}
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
                  rx={6}
                  data-last={last || undefined}
                  className={styles.barRect}
                />
              </svg>
              <span className={styles.barLabel}>
                {entry ? t("desk.entryL") : `+${bare(ladderSantim[i - 1]!)}`}
              </span>
            </div>
          );
        })}
      </div>
      <div aria-hidden="true" className={styles.legend}>
        <span className={styles.legendItem}>
          <span className={styles.swatch} />
          {t("desk.spentL")}
        </span>
        <span className={styles.legendItem}>
          <span data-last="" className={styles.swatch} />
          {etb(maxSpendSantim)}
        </span>
      </div>
      <ol data-chart-text="" className="sr-only">
        <li>{t("desk.srEntry", { total: etb(entryFeeSantim) })}</li>
        {ladderSantim.map((fee, i) => (
          <li key={i}>
            {t("desk.srBid", { n: i + 1, fee: etb(fee), total: etb(totals[i + 1]!) })}
          </li>
        ))}
      </ol>
    </section>
  );
}

function Practice() {
  const t = useT("howItWorks");
  return (
    <div className={styles.practice}>
      <p className={styles.practiceText}>
        <b className={styles.practiceTitle}>{t("desk.practiceT")}</b>
        {t("desk.practiceB")}
      </p>
      <ShellLink href="/practice/" className={`${styles.softButton} focus-ring`}>
        <svg aria-hidden="true" width={15} height={15} viewBox="0 0 24 24">
          <path d="M8 5.5v13l11-6.5z" fill="currentColor" />
        </svg>
        {t("desk.practiceCta")}
      </ShellLink>
    </div>
  );
}

function Loading() {
  return (
    // The loaded article's shape: the four cards, then the chart (no numbers before the answer).
    <div aria-busy="true" data-info-loading="">
      <div className={styles.grid}>
        {[1, 2, 3, 4].map((n) => (
          <div key={n} className={`${styles.card} ${styles.skeleton}`} />
        ))}
      </div>
      <div className={`${styles.card} ${styles.skeleton} ${styles.skeletonChart}`} />
    </div>
  );
}
