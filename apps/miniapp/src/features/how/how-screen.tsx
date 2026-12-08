"use client";

// I1 How it works (`/how-it-works`; the F3HowItWorks board on the V2 kit; F34b): the 4 steps, the ladder's fees as chips,
// the clock's reset in each phase, and the cost box (the entry, every bid together, the most a drop can cost), all from
// `/config`'s `defaultDrop` in santim, never a literal (rule 3, design-spec §2.13). The refund line is money-copy §12's.
// "Try a practice drop" shows once `/practice` is built (its route row gets a heading, F35). From 1024 px the desktop
// page (F99, desktop-how.tsx) takes its place; below, this page is unchanged.
import { cumulativeSpend, formatCountdown } from "@drop/core-ts";
import { toProblem, type ApiClient } from "@drop/api";
import { useFormatEtb, useT } from "@drop/i18n";
import { States } from "@drop/ui";
import { BackBar, Skeleton } from "@drop/ui/kit";
import type { ReactNode } from "react";
import { GenericError } from "../../components/generic-error";
import { api as appApi } from "../../lib/api";
import { ROUTES } from "../../routes";
import { ShellLink } from "../../shell/shell-link";
import { useDefaultDrop, type DefaultDrop } from "../../config/use-default-drop";
import { BackLink } from "../../lib/back";
import { InfoSwitch } from "../info-desktop/info-switch";
import { LazyDesktopHow } from "./desktop-how-lazy";

/** The phases the board draws in red: the clock's last stretch. */
const RED_PHASES: ReadonlySet<string> = new Set(["FINAL", "LAST"]);

/** `/practice` is built once its row has the heading the static export renders (F35). */
const PRACTICE_READY = ROUTES.some((route) => route.path === "/practice" && "headingKey" in route);

export interface HowDeps {
  api?: ApiClient;
  /** Whether "Try a practice drop" shows (default: `/practice` is built). */
  practiceReady?: boolean;
}

export function HowScreen({ api = appApi, practiceReady = PRACTICE_READY }: HowDeps) {
  return (
    <InfoSwitch
      phone={(hidden) => <HowPhone api={api} practiceReady={practiceReady} hidden={hidden} />}
      desktop={<LazyDesktopHow api={api} practiceReady={practiceReady} />}
    />
  );
}

/** The phone page (I1, F34b), unchanged by F99; `hidden` from 1024 px, where the desktop page shows. */
function HowPhone({
  api,
  practiceReady,
  hidden,
}: {
  api: ApiClient;
  practiceReady: boolean;
  hidden: boolean;
}) {
  const t = useT("howItWorks");
  const terms = useDefaultDrop(api);
  let body: ReactNode;
  // Terms already read stay on screen through a failed refetch (a resume offline): they change rarely (quality Q2).
  if (terms.data) body = <Explained terms={terms.data} practiceReady={practiceReady} />;
  else if (terms.isPending) body = <Loading />;
  else {
    const retry = () => void terms.refetch();
    body =
      toProblem(terms.error).code === "NETWORK" ? (
        <States state="offline" onRetry={retry} retryBusy={terms.isFetching} />
      ) : (
        <GenericError onRetry={retry} busy={terms.isFetching} />
      );
  }
  return (
    <div className={`flex min-h-dvh flex-col bg-white${hidden ? " lg:hidden" : ""}`}>
      <BackBar title={t("title")} backTo="/me/" Link={BackLink} />
      <main className="flex flex-1 flex-col px-page-x pt-s-2 pb-s-7">{body}</main>
    </div>
  );
}

function Explained({ terms, practiceReady }: { terms: DefaultDrop; practiceReady: boolean }) {
  const t = useT("howItWorks");
  const etb = useFormatEtb();
  const { entryFeeSantim, ladderSantim, phases, maxSpendSantim } = terms;
  const maxBids = String(ladderSantim.length);
  // Every bid together: the cost of all of them less the entry (core-ts, integer santim).
  const bidsSantim =
    cumulativeSpend({ bidsUsed: ladderSantim.length, entryFeeSantim, ladderSantim }) -
    entryFeeSantim;
  return (
    <>
      <ol className="flex flex-col gap-s-7">
        <Step n={1} title={t("s1", { entry: etb(entryFeeSantim) })} body={t("s1b")} />
        <Step n={2} title={t("s2")} body={t("s2b", { maxBids })}>
          <ul
            // One row of equal columns, whatever the ladder's length: classes, never an inline style (F42).
            className="mt-s-3 grid auto-cols-fr grid-flow-col gap-1 text-caption font-bold tabular-nums"
          >
            {ladderSantim.map((fee, i) => (
              // The line ends "(ETB):", so each chip is the formatter's amount without its currency (whatever space
              // follows it).
              <li key={i} className="rounded-sm bg-line-soft py-1 text-center text-text">
                {etb(fee).replace(/^ETB\s+/, "")}
              </li>
            ))}
          </ul>
        </Step>
        <Step n={3} title={t("s3")} body={t("s3b")}>
          <ul className="mt-s-3 grid auto-cols-fr grid-flow-col gap-s-2 text-caption text-text-2 tabular-nums">
            {phases.map((phase) => (
              <li key={phase.fromS} data-kind={phase.kind ?? undefined}>
                {/* The last phases in red, by kind, never by place (design-spec §2.5): FINAL and LAST. */}
                <span
                  aria-hidden="true"
                  className={`mb-1 block h-1.5 rounded-pill ${RED_PHASES.has(phase.kind) ? "bg-red" : "bg-line-strong"}`}
                />
                {formatCountdown(phase.resetS * 1000)}
              </li>
            ))}
          </ul>
        </Step>
        <Step n={4} title={t("s4")} body={t("s4b")} />
      </ol>
      <dl className="mt-s-8 flex flex-col gap-s-2 rounded-v2-card bg-paper px-s-6 py-s-5 tabular-nums">
        <Cost label={t("costEntry")} amount={etb(entryFeeSantim)} />
        <Cost label={t("costBids", { maxBids })} amount={etb(bidsSantim)} />
        <div aria-hidden="true" className="h-px bg-line" />
        <Cost label={t("costMax")} amount={etb(maxSpendSantim)} strong />
      </dl>
      <p className="mt-s-5 flex items-start gap-s-3 text-caption text-text-2">
        <ShieldIcon />
        {t("refund")}
      </p>
      {practiceReady ? (
        <div className="mt-auto pt-s-8">
          <ShellLink
            href="/practice/"
            className="inset-shadow-ring-2 flex min-h-13 items-center justify-center gap-s-3 rounded-v2-btn text-v2-body font-bold text-text focus-ring"
          >
            <PlayIcon />
            {t("practice")}
          </ShellLink>
        </div>
      ) : null}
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
    <li className="flex gap-s-5">
      <span
        aria-hidden="true"
        className="flex size-8 shrink-0 items-center justify-center rounded-pill bg-text text-body-s font-bold text-white"
      >
        {n}
      </span>
      <span className="min-w-0 flex-1">
        <b className="block text-v2-body font-bold text-text">{title}</b>
        <span className="block text-body-s text-text-3">{body}</span>
        {children}
      </span>
    </li>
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
    <div
      className={`flex items-baseline justify-between gap-s-5 ${strong ? "text-v2-body" : "text-body-s"}`}
    >
      <dt className={strong ? "font-bold text-text" : "text-text-3"}>{label}</dt>
      <dd className="shrink-0 font-bold text-text">{amount}</dd>
    </div>
  );
}

function Loading() {
  return (
    // The loaded page's shape: the steps, then the paper cost box (design-match D7).
    <div aria-busy="true" className="flex flex-col gap-s-5">
      <Skeleton variant="row" count={4} />
      <div className="h-28 rounded-v2-card bg-paper motion-safe:animate-pulse" />
    </div>
  );
}

function ShieldIcon() {
  return (
    <svg
      aria-hidden="true"
      width={16}
      height={16}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="mt-0.5 shrink-0 text-green-text"
    >
      <path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z" />
      <path d="M8.5 12l2.5 2.5 4.5-5" />
    </svg>
  );
}

function PlayIcon() {
  return (
    <svg
      aria-hidden="true"
      width={18}
      height={18}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M10 8.5l5 3.5-5 3.5z" />
    </svg>
  );
}
