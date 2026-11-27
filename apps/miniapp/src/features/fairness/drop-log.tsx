"use client";

import {
  DROPS_STALE_MS,
  bidLogQuery,
  dailyRootQuery,
  dropQuery,
  resultQuery,
  toProblem,
  type ApiClient,
  type DailyRoot,
  type Schemas,
} from "@drop/api";
import { useFormatDate, useT } from "@drop/i18n";
import { AlertIcon, Button, CheckIcon, States, buttonClass, noBreak, shownMask } from "@drop/ui";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { GenericError } from "../../components/generic-error";
import { isDropId } from "../../lib/drop-id";
import type { PublicLinks } from "../../lib/public-links";
import { dayOf, logState, rootState } from "./fairness-view";

type Result = Schemas["DropResult"];

/** The contract's hash format. Anything else is shown as text but never put in a command to run (review SEC1). */
const HEX_HASH = /^[0-9a-f]{64}$/;

interface Props {
  /** The page's `?id=`: it only chooses what to read, and never reaches a link (plan D5). */
  dropId: string;
  api: ApiClient;
  links: PublicLinks;
}

/**
 * One drop's log on F4 (F10b plan, Design): its result (the final hash, the bid count), the day hash it belongs to, the
 * links to the log CSV, its terms and the day's root, the verifier commands, and the bid rows. Every link is built from
 * an API answer's values (the result's `dropId`, the Addis day of its `closedAt`, or the drop's own `id` while it
 * runs), never from the page's URL.
 */
export function DropLog({ dropId, api, links }: Props) {
  if (!isDropId(dropId)) return <NotAvailable />;
  return <DropLogReads dropId={dropId} api={api} links={links} />;
}

function NotAvailable() {
  const t = useT();
  return (
    <section className="flex flex-col gap-3 rounded-card bg-white p-4">
      <h2 className="text-title text-indigo">{t("detail.notFound")}</h2>
      <Link
        href="/settings/fairness/"
        prefetch={false}
        className={buttonClass({ variant: "secondary", className: "w-full" })}
      >
        {t("fairness.seeRecent")}
      </Link>
    </section>
  );
}

/** A read that never answered: not available (404, 422), G3 (no answer), or the generic error, each with a retry. */
function ReadFailed({ error, retry, busy }: { error: unknown; retry: () => void; busy: boolean }) {
  const code = toProblem(error).code;
  if (code === "NOT_FOUND" || code === "VALIDATION") return <NotAvailable />;
  return code === "NETWORK" ? (
    <States state="offline" onRetry={retry} retryBusy={busy} />
  ) : (
    <GenericError onRetry={retry} busy={busy} />
  );
}

/** Where this drop stands in its day's published hash. */
type DayView =
  | { kind: "unknown" }
  | { kind: "loading" }
  | { kind: "failed" }
  | { kind: "pending" }
  | { kind: "missing"; root: DailyRoot }
  | { kind: "found"; root: DailyRoot; finalHash: string };

function DropLogReads({ dropId, api, links }: Props) {
  const t = useT("fairness");
  const tAll = useT();
  // The product's name, and whether a drop with no result yet runs or hasn't started (and its own id then).
  const drop = useQuery(dropQuery(api, dropId, false));
  // `null`: the drop isn't over (409 INVALID_STATE), so the log so far.
  const result = useQuery(resultQuery(api, dropId, false));
  const answer = result.data;
  const day = answer && answer.finalHash !== null ? dayOf(answer) : null;
  const root = useQuery({ ...dailyRootQuery(api, day ?? ""), enabled: day !== null });

  // The data first: a failed re-read (on focus, on reconnect) keeps what the page showed (review Q1).
  if (answer === undefined) {
    if (result.isPending) return <States state="loading" count={1} />;
    return (
      <ReadFailed
        error={result.error}
        retry={() => void result.refetch()}
        busy={result.isFetching}
      />
    );
  }
  // No result yet: whether the drop runs or hasn't started is the drop's own status (review Q4).
  if (answer === null && drop.data === undefined) {
    if (drop.isPending) return <States state="loading" count={1} />;
    return (
      <ReadFailed error={drop.error} retry={() => void drop.refetch()} busy={drop.isFetching} />
    );
  }

  const state =
    answer === null && drop.data?.status === "SCHEDULED" ? "upcoming" : logState(answer);
  // The id the links carry: from an API answer, never the URL's (plan D5).
  const apiId = answer?.dropId ?? drop.data?.id ?? null;
  const product = drop.data?.product.name;

  let dayView: DayView | null = null;
  if (answer && state === "ended") {
    if (day === null) dayView = { kind: "unknown" };
    else if (root.data === undefined)
      dayView = root.isError ? { kind: "failed" } : { kind: "loading" };
    else if (root.data === null) dayView = { kind: "pending" };
    else {
      const line = root.data.drops.find((entry) => entry.dropId === answer.dropId);
      dayView =
        line && rootState(root.data, answer) === "found"
          ? { kind: "found", root: root.data, finalHash: line.finalHash }
          : { kind: "missing", root: root.data };
    }
  }

  return (
    <section aria-labelledby="drop-log-title" className="flex flex-col gap-4">
      <h2 id="drop-log-title" className="text-title text-indigo">
        {product ? t("dropTitle", { product }) : t("dropTitleNoName")}
      </h2>
      {state === "neverStarted" || state === "upcoming" ? (
        <p className="rounded-card bg-white p-4 text-body text-v1-body">
          {state === "upcoming" ? tAll("result.pendingScheduled") : t("neverStarted")}
        </p>
      ) : (
        <>
          {answer && dayView ? (
            <Chain
              result={answer}
              dayView={dayView}
              retryDay={() => void root.refetch()}
              retryBusy={root.isFetching}
            />
          ) : (
            <p className="rounded-card bg-white p-4 text-body text-v1-body">{t("notOver")}</p>
          )}
          {apiId && isDropId(apiId) ? (
            <Check dropId={apiId} day={day} dayView={dayView} links={links} />
          ) : null}
          <Bids dropId={dropId} api={api} ended={state === "ended"} />
        </>
      )}
    </section>
  );
}

/** A hash: labelled, shown whole (the point is to compare it), breaking anywhere so nothing overflows at 360 px. */
function Hash({ value }: { value: string }) {
  return (
    <code
      lang="en"
      translate="no"
      className="mt-1 block rounded-chip bg-surface p-2 font-mono text-small break-all text-v1-body"
    >
      {value}
    </code>
  );
}

/** An ended drop's chain: its bid count, final hash and the day hash that holds it. */
function Chain({
  result,
  dayView,
  retryDay,
  retryBusy,
}: {
  result: Result;
  dayView: DayView;
  retryDay: () => void;
  retryBusy: boolean;
}) {
  const t = useT("fairness");
  return (
    <div className="flex flex-col gap-3 rounded-card bg-white p-4">
      <p className="text-body text-indigo">{t("bids", { count: result.totalBids })}</p>
      <div>
        <h3 className="text-small font-bold text-v1-secondary">{t("finalHash")}</h3>
        <Hash value={result.finalHash ?? ""} />
      </div>
      <Day result={result} view={dayView} retry={retryDay} retryBusy={retryBusy} />
    </div>
  );
}

/** The day hash this drop belongs to: found, missing, not published yet, unknown (cancelled), or failed. */
function Day({
  result,
  view,
  retry,
  retryBusy,
}: {
  result: Result;
  view: DayView;
  retry: () => void;
  retryBusy: boolean;
}) {
  const t = useT("fairness");
  const tc = useT("common");
  const formatDate = useFormatDate();
  // The day it ended (0.13.9's `endedAt`, as `dayOf`; the close on an older server).
  const ended = result.endedAt ?? result.closedAt;
  if (view.kind === "unknown" || ended === null) {
    return <DayLine tone="neutral">{t("dayUnknown")}</DayLine>;
  }

  let body: ReactNode;
  switch (view.kind) {
    case "loading":
      body = (
        <p aria-busy="true" className="text-small text-v1-secondary">
          {tc("busy")}
        </p>
      );
      break;
    case "failed":
      body = (
        <div className="flex flex-col gap-2">
          <DayLine tone="warning">{t("dayFailed")}</DayLine>
          <Button variant="secondary" onClick={retry} busy={retryBusy} busyLabel={tc("busy")}>
            {tc("tryAgain")}
          </Button>
        </div>
      );
      break;
    case "pending":
      body = <DayLine tone="neutral">{t("dayPending")}</DayLine>;
      break;
    case "missing":
    case "found":
      body = (
        <>
          <Hash value={view.root.rootHash} />
          <DayLine tone={view.kind === "found" ? "ok" : "warning"}>
            {view.kind === "found" ? t("dayFound") : t("dayMissing")}
          </DayLine>
        </>
      );
      break;
  }

  return (
    <div>
      <h3 className="text-small font-bold text-v1-secondary">
        {t("dayTitle", { date: noBreak(formatDate(ended, "day")) })}
      </h3>
      {body}
    </div>
  );
}

function DayLine({ tone, children }: { tone: "ok" | "warning" | "neutral"; children: ReactNode }) {
  const color =
    tone === "ok" ? "text-leading" : tone === "warning" ? "text-outbid" : "text-v1-secondary";
  return (
    <p className={`mt-1 flex items-start gap-2 text-small ${color}`}>
      {tone === "ok" ? <CheckIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" /> : null}
      {tone === "warning" ? (
        <AlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      ) : null}
      <span>{children}</span>
    </p>
  );
}

/**
 * The files and the verifier commands (plan D5, D7). The day's file only once that day is published. The commands only
 * when the published day lists this drop: `--final` takes the drop's line in that root, so an OK means "this is the log
 * that was published" (0.12.0; review C2). The commands are shell text, not copy: never translated.
 */
function Check({
  dropId,
  day,
  dayView,
  links,
}: {
  dropId: string;
  day: string | null;
  /** `null` while the drop runs (no final hash yet). */
  dayView: DayView | null;
  links: PublicLinks;
}) {
  const t = useT("fairness");
  const titleId = useId();
  const published = dayView?.kind === "found" || dayView?.kind === "missing";
  const files: { href: string; label: string }[] = [
    { href: links.logCsv(dropId), label: t("linkCsv") },
    { href: links.dropTerms(dropId), label: t("linkTerms") },
    ...(published && day ? [{ href: links.dailyRoot(day), label: t("linkDay") }] : []),
  ];
  const anchored =
    dayView?.kind === "found" && HEX_HASH.test(dayView.finalHash) ? dayView.finalHash : null;
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-2 rounded-card bg-white p-4">
      <h3 id={titleId} className="text-title text-indigo">
        {t("checkTitle")}
      </h3>
      <p className="text-body text-v1-body">{t("checkIntro")}</p>
      <ul role="list" className="flex flex-col">
        {files.map((file) => (
          <li key={file.href} className="border-b border-line last:border-0">
            <a
              href={file.href}
              rel="noopener noreferrer"
              className="flex min-h-12 items-center text-body text-link underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-indigo"
            >
              {file.label}
            </a>
          </li>
        ))}
      </ul>
      {anchored ? (
        <>
          <Command>{`python verify_hash_chain.py log.csv --terms drop.json --final ${anchored}`}</Command>
          <Command>{"python verify_daily_root.py root.json"}</Command>
          <p className="text-small text-v1-secondary">
            {t.rich("checkFinal", {
              code: (chunks) => (
                <code lang="en" translate="no" className="font-mono">
                  {chunks}
                </code>
              ),
            })}
          </p>
        </>
      ) : dayView?.kind !== "missing" ? (
        <p className="text-small text-v1-secondary">{t("commandsLater")}</p>
      ) : null}
    </section>
  );
}

function Command({ children }: { children: string }) {
  return (
    <pre
      lang="en"
      translate="no"
      className="rounded-chip bg-surface p-2 font-mono text-small wrap-anywhere whitespace-pre-wrap text-v1-body"
    >
      <code>{children}</code>
    </pre>
  );
}

/**
 * The bid rows (`GET /drops/{dropId}/bids`, 100 a page, oldest first): `#seq`, the bidder's handle as hashed, the bid's
 * number for that bidder, the server's time in Addis, and the API's `phoneMask` or "number hidden" (rule 9). An ended
 * drop's log never changes, so it is read once (review P1); a running drop's is read again after 30 s. After Show more,
 * focus moves to the first new row, so it isn't lost when the last page takes the button away (review A1).
 */
function Bids({ dropId, api, ended }: { dropId: string; api: ApiClient; ended: boolean }) {
  const t = useT();
  const formatDate = useFormatDate();
  const titleId = useId();
  const log = useInfiniteQuery({
    ...bidLogQuery(api, dropId),
    staleTime: ended ? Infinity : DROPS_STALE_MS,
  });
  const list = useRef<HTMLOListElement>(null);
  /** The row to focus once it is on screen: the first of the page Show more asked for. */
  const [focusRow, setFocusRow] = useState<number | null>(null);
  const rows = log.data?.pages.flatMap((page) => page.items) ?? [];
  const shown = rows.length;
  useEffect(() => {
    if (focusRow === null) return;
    const row = list.current?.children[focusRow];
    if (row instanceof HTMLElement) {
      row.focus();
      setFocusRow(null);
    }
  }, [focusRow, shown]);

  if (log.isPending) return <States state="loading" count={1} />;
  if (!log.data) {
    // 0.13.0 (B21, ADR-019 §4): a running drop's log is its players' only; to this public read it isn't open yet, so
    // the rows aren't shown (F34 decides what the V2 page says). Not an error to retry.
    const code = toProblem(log.error).code;
    if (code === "UNAUTHENTICATED" || code === "NOT_REGISTERED") return null;
    return <ReadFailed error={log.error} retry={() => void log.refetch()} busy={log.isFetching} />;
  }
  if (rows.length === 0) {
    return (
      <p className="rounded-card bg-white p-4 text-body text-v1-secondary">
        {t("fairness.noBids")}
      </p>
    );
  }

  const showMore = async () => {
    const from = rows.length;
    const next = await log.fetchNextPage();
    if (!next.isError && (next.data?.pages.flatMap((page) => page.items).length ?? 0) > from) {
      setFocusRow(from);
    }
  };

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3">
      <h3 id={titleId} className="px-1 text-small font-bold text-v1-secondary">
        {t("fairness.bidsTitle")}
      </h3>
      <ol ref={list} role="list" aria-labelledby={titleId} className="rounded-card bg-white px-4">
        {rows.map((bid) => (
          <li
            key={bid.seq}
            tabIndex={-1}
            className="border-b border-line py-2 last:border-0 focus-visible:outline-2 focus-visible:outline-indigo"
          >
            <p className="flex flex-wrap items-baseline gap-x-2 text-body">
              <span lang="en" translate="no" className="text-v1-secondary">
                {t("fairness.seq", { seq: bid.seq })}
              </span>
              <span className="font-bold break-all text-indigo">{bid.handle}</span>
              <span className="text-v1-body">{t("detail.feeBid", { n: bid.bidNumber })}</span>
            </p>
            {/* Two lines in every row, so a short mask doesn't jump up beside the time. */}
            <p className="text-small text-v1-secondary">{formatDate(bid.acceptedAt, "time")}</p>
            <p className="text-small text-v1-secondary">
              {noBreak(shownMask(bid.phoneMask) ?? t("live.verified"))}
            </p>
          </li>
        ))}
      </ol>
      {log.isFetchNextPageError ? (
        // A new node for each failure, so a second one is announced too (review A3).
        <p key={log.errorUpdateCount} role="alert" className="text-small text-outbid">
          {t("fairness.moreFailed")}
        </p>
      ) : null}
      {log.hasNextPage ? (
        <Button
          variant="secondary"
          onClick={() => void showMore()}
          busy={log.isFetchingNextPage}
          busyLabel={t("common.busy")}
        >
          {t("fairness.showMore")}
        </Button>
      ) : null}
    </section>
  );
}
