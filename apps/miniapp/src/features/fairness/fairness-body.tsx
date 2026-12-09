"use client";

// Fairness's content, the owner's new mix (9 Dec 2026, F101; the boards "Final · Fairness (new mix)" and "Desktop ·
// Fairness"), the same on the phone page and the desktop chunk (plan D1): the pledge (the approved line: no staff
// blocking is claimed), how the winner is decided, every bid on record (the 3 latest finished drops with their bid logs,
// then the daily code for experts) and the rules that protect you: the cap with `/config` `defaultDrop`'s max, Limits
// only with `flags.saferPlay` (design-spec §2.10), the cancelled-drop refund. Public reads only.
import { dailyRootQuery, recentResultsQuery, type ApiClient } from "@drop/api";
import { useFormatEtb, useT } from "@drop/i18n";
import { useNow, useNowSelect } from "@drop/ui";
import { Button, Skeleton } from "@drop/ui/kit";
import { useQuery } from "@tanstack/react-query";
import { useId, useState } from "react";
import { useConfig } from "../../config/use-config";
import { useDefaultDrop } from "../../config/use-default-drop";
import { addisDay, useAddisDate } from "../../lib/addis-date";
import { ShellLink } from "../../shell/shell-link";
import { recentRowsOf, type RecentRow } from "./recent-results";
import styles from "./fairness.module.css";

export type FairnessLayout = "phone" | "desk";

const DAY_MS = 86_400_000;

export function FairnessBody({ api, layout }: { api: ApiClient; layout: FairnessLayout }) {
  return (
    <div data-fair={layout} className={`${styles.body} ${layout === "desk" ? styles.desk : ""}`}>
      <Pledge />
      <div className={styles.pair}>
        <Decide />
        <Record api={api} />
      </div>
      <Rules api={api} />
    </div>
  );
}

function Pledge() {
  const t = useT("fairness");
  const id = useId();
  return (
    <section aria-labelledby={id} data-pledge="" className={`${styles.card} ${styles.pledge}`}>
      <span aria-hidden="true" className={styles.pledgeIcon}>
        <ShieldIcon className={styles.pledgeSvg} />
      </span>
      <div className={styles.pledgeText}>
        <h2 id={id} className={styles.pledgeTitle}>
          {t("pledge")}
        </h2>
        <p className={styles.pledgeBody}>{t("pledgeBody")}</p>
      </div>
    </section>
  );
}

function Decide() {
  const t = useT("fairness");
  const id = useId();
  return (
    <section aria-labelledby={id} data-decide="" className={styles.card}>
      <h2 id={id} className={styles.cardTitle}>
        {t("howTitle")}
      </h2>
      <ol>
        {(["0", "1", "2"] as const).map((n, i) => (
          <li key={n} className={styles.point}>
            <b aria-hidden="true" className={styles.pointNo}>
              {i + 1}
            </b>
            <span>{t(`how.${n}`)}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Record({ api }: { api: ApiClient }) {
  const t = useT("fairness");
  const id = useId();
  return (
    <section aria-labelledby={id} data-record="" className={styles.card}>
      <h2 id={id} className={styles.cardTitle}>
        {t("logTitle")}
      </h2>
      <p className={styles.cardBody}>{t("logBody")}</p>
      <Recent api={api} />
      <DailyCode api={api} />
    </section>
  );
}

/**
 * The latest finished drops (plan D6), from the results tab's first page: skeleton rows while it's read; with nothing to
 * list, or a failed read, today's "See recent drops ›" to Winners instead (no new copy for a state the board lacks).
 */
function Recent({ api }: { api: ApiClient }) {
  const t = useT("fairness");
  const recent = useQuery({ ...recentResultsQuery(api), select: recentRowsOf });
  const days = useAddisDays();
  if (recent.isPending) {
    return (
      <div aria-busy="true" data-recent-loading="" className={styles.recentLoading}>
        <Skeleton variant="row" count={3} />
      </div>
    );
  }
  if (!recent.data?.length) {
    return (
      <ShellLink href="/winners/" className={`${styles.recentFallback} focus-ring`}>
        {t("seeRecent")}
        <span aria-hidden="true">&nbsp;›</span>
      </ShellLink>
    );
  }
  return (
    <ul data-recent="" className={styles.recent}>
      {recent.data.map((row) => (
        <RecentItem key={row.code} row={row} days={days} />
      ))}
    </ul>
  );
}

function RecentItem({ row, days }: { row: RecentRow; days: AddisDays }) {
  const t = useT("fairness");
  const day = useDayWord(days);
  const id = useId();
  const meta =
    row.kind === "cancelled"
      ? t("logCancelled")
      : [t("logWon", { name: row.handle }), day(row.at)].filter(Boolean).join(" · ");
  return (
    <li data-recent-row={row.kind} className={styles.row}>
      <span className={styles.rowText}>
        <b id={id} className={styles.rowName}>
          {row.name}
        </b>{" "}
        <span className={styles.rowMeta}>· {meta}</span>
      </span>
      {/* Three links of the same name: each described by its prize (plan D7). */}
      <ShellLink href={row.href} aria-describedby={id} className={`${styles.rowLink} focus-ring`}>
        {t("open")}
      </ShellLink>
    </li>
  );
}

/** Today and yesterday in Addis ("2026-12-09|2026-12-08"), null until the clock is known. */
type AddisDays = string | null;

/** One ticker for the list, which re-renders only when the Addis day turns (review Q3). */
function useAddisDays(): AddisDays {
  return useNowSelect(60_000, (now) =>
    now === null
      ? null
      : `${addisDay(new Date(now).toISOString())}|${addisDay(new Date(now - DAY_MS).toISOString())}`,
  );
}

/**
 * A drop's day in Addis, as the board writes it in a row: "today", "yesterday", else the date ("Dec 6"; the Ethiopian
 * month and day in am, `useAddisDate`). Empty until the clock is known (no day against the wrong now).
 */
function useDayWord(days: AddisDays) {
  const t = useT("fairness");
  const dated = useAddisDate();
  return (iso: string) => {
    if (days === null) return "";
    const [today, yesterday] = days.split("|");
    const day = addisDay(iso);
    if (day === today) return t("logToday");
    if (day === yesterday) return t("logYesterday");
    return dated(day);
  };
}

/** "For experts": opens onto the latest day's root (read only once opened; F34b). */
function DailyCode({ api }: { api: ApiClient }) {
  const t = useT("fairness");
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((value) => !value)}
        className={`${styles.expertsButton} focus-ring`}
      >
        <span>{t("experts")}</span>
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          data-open={open || undefined}
          className={styles.chevron}
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>
      <div id={id} hidden={!open}>
        {open ? <Latest api={api} /> : null}
      </div>
    </div>
  );
}

/**
 * The latest Addis day that can be published, yesterday (a day's code is out from 00:05 the next day, contract), named
 * in every state (the owner, 29 Nov 2026): found, not out yet, or failed.
 */
function Latest({ api }: { api: ApiClient }) {
  const t = useT("fairness");
  const common = useT("common");
  const now = useNow(60_000);
  // The latest Addis day that can be published: yesterday (a day's date needs no server offset).
  const day = now === null ? null : addisDay(new Date(now - DAY_MS).toISOString());
  const root = useQuery({ ...dailyRootQuery(api, day ?? ""), enabled: day !== null });
  const dated = useAddisDate();
  if (day === null || root.isPending) {
    return (
      <div aria-busy="true" className="pb-s-2">
        <Skeleton variant="row" />
      </div>
    );
  }
  // Every state names the day it speaks of, so "that day's" points somewhere (F34b design-match D3).
  const title = (
    <p className="text-caption font-bold text-text">{t("dayTitle", { date: dated(day) })}</p>
  );
  if (root.isError) {
    return (
      <div className="flex flex-col items-start gap-s-2 pb-s-2">
        {title}
        <p role="alert" className="text-caption text-red-text">
          {t("dayFailed")}
        </p>
        <Button variant="quiet" onClick={() => void root.refetch()} loading={root.isFetching}>
          {common("tryAgain")}
        </Button>
      </div>
    );
  }
  if (root.data === null) {
    return (
      <div className="flex flex-col gap-s-2 pb-s-2">
        {title}
        <p className="text-caption text-text-3">{t("dayPending")}</p>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-s-2 pb-s-2">
      {title}
      <code className="rounded-md bg-paper px-s-4 py-s-3 text-caption break-words text-text tabular-nums">
        {root.data.rootHash.match(/.{1,8}/g)!.join(" ")}
      </code>
      <p className="text-caption text-text-3">{t("codeNote")}</p>
    </div>
  );
}

/**
 * "Rules that protect you". They wait for `/config` (one read with the terms): the cap's example needs its max, and
 * Limits never pops in late (F99 Q4). Without an answer: no cap (no number without its source), Limits by the bundled
 * phase-1 flags.
 */
function Rules({ api }: { api: ApiClient }) {
  const t = useT("fairness");
  const etb = useFormatEtb();
  const id = useId();
  const { flags } = useConfig(api);
  const terms = useDefaultDrop(api);
  const max = terms.data ? etb(terms.data.maxSpendSantim) : null;
  // The boards' order: the cap, the limits (safer play only), the cancelled drop.
  const rules: { rule: "cap" | "limits" | "cancelled"; body: string }[] = [
    ...(max === null ? [] : [{ rule: "cap" as const, body: t("rules.cap.v", { max }) }]),
    ...(flags.saferPlay ? [{ rule: "limits" as const, body: t("rules.limits.v") }] : []),
    { rule: "cancelled", body: t("rules.cancelled.v") },
  ];
  return (
    <section aria-labelledby={id} data-rules="" className={styles.rules}>
      <h2 id={id} className={styles.rulesTitle}>
        {t("protectT")}
      </h2>
      {terms.isPending ? (
        <div aria-busy="true" data-rules-loading="" className={styles.ruleList}>
          <div className={styles.rule}>
            <span className={styles.skeletonLine} />
          </div>
        </div>
      ) : (
        <ul className={styles.ruleList}>
          {rules.map(({ rule, body }) => (
            <li key={rule} data-rule={rule} className={styles.rule}>
              <span aria-hidden="true" className={styles.ruleIcon}>
                <ShieldIcon className={styles.ruleSvg} />
              </span>
              <span className={styles.ruleText}>
                <b className={styles.ruleTitle}>{t(`rules.${rule}.k`)}</b>
                <span className={styles.ruleBody}>{body}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ShieldIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M12 3l8 3v6c0 4.5-3.4 8.2-8 9-4.6-.8-8-4.5-8-9V6z" />
      <path d="M8.5 12l2.5 2.5 4.5-5" />
    </svg>
  );
}
