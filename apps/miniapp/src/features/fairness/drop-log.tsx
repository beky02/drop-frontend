"use client";

import {
  bidLogQuery,
  dailyRootQuery,
  dropQuery,
  resultQuery,
  toProblem,
  type ApiClient,
  type Schemas,
} from "@drop/api";
import { useFormatDate, useT } from "@drop/i18n";
import { AlertIcon, Button, CheckIcon, States, buttonClass, noBreak, shownMask } from "@drop/ui";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useId, type ReactNode } from "react";
import { GenericError } from "../../components/generic-error";
import { isDropId } from "../../lib/drop-id";
import type { PublicLinks } from "../../lib/public-links";
import { dayOf, logState, rootState } from "./fairness-view";

type Result = Schemas["DropResult"];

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
        {t("fairness.title")}
      </Link>
    </section>
  );
}

function DropLogReads({ dropId, api, links }: Props) {
  const t = useT("fairness");
  const tAll = useT();
  // The product's name, and the drop's own id while it runs (no result yet). Its failure only drops the name.
  const drop = useQuery(dropQuery(api, dropId, false));
  // `null`: the drop isn't over (409 INVALID_STATE), so the log so far.
  const result = useQuery(resultQuery(api, dropId, false));

  if (result.isPending) return <States state="loading" count={1} />;
  if (result.isError) {
    const code = toProblem(result.error).code;
    const retry = () => void result.refetch();
    if (code === "NOT_FOUND" || code === "VALIDATION") return <NotAvailable />;
    return code === "NETWORK" ? (
      <States state="offline" onRetry={retry} retryBusy={result.isFetching} />
    ) : (
      <GenericError onRetry={retry} busy={result.isFetching} />
    );
  }

  const answer = result.data;
  // No result yet: whether the drop runs or hasn't started is the drop's status, so wait for it.
  if (answer === null && drop.isPending) return <States state="loading" count={1} />;
  const state =
    answer === null && drop.data?.status === "SCHEDULED" ? "upcoming" : logState(answer);
  // The id the links carry: from an API answer, never the URL's (plan D5).
  const apiId = answer?.dropId ?? drop.data?.id ?? null;
  const product = drop.data?.product.name;

  return (
    <section aria-labelledby="drop-log-title" className="flex flex-col gap-4">
      <h2 id="drop-log-title" className="text-title text-indigo">
        {product ? t("dropTitle", { product }) : t("dropTitleNoName")}
      </h2>
      {state === "neverStarted" || state === "upcoming" ? (
        <p className="rounded-card bg-white p-4 text-body text-text-3">
          {state === "upcoming" ? tAll("result.pendingScheduled") : t("neverStarted")}
        </p>
      ) : (
        <>
          {answer && state === "ended" ? (
            <Chain result={answer} api={api} />
          ) : (
            <p className="rounded-card bg-white p-4 text-body text-text-3">{t("notOver")}</p>
          )}
          {apiId && isDropId(apiId) ? (
            <Check result={state === "ended" ? answer : null} dropId={apiId} links={links} />
          ) : null}
          <Bids dropId={dropId} api={api} />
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
      className="mt-1 block rounded-chip bg-surface p-2 font-mono text-small break-all text-text-3"
    >
      {value}
    </code>
  );
}

/** An ended drop's chain: its bid count, final hash and the day hash that holds it. */
function Chain({ result, api }: { result: Result; api: ApiClient }) {
  const t = useT("fairness");
  const finalId = useId();
  return (
    <div className="flex flex-col gap-3 rounded-card bg-white p-4">
      <p className="text-body text-indigo">{t("bids", { count: result.totalBids })}</p>
      <div>
        <h3 id={finalId} className="text-small font-bold text-text-2">
          {t("finalHash")}
        </h3>
        <Hash value={result.finalHash ?? ""} />
      </div>
      <Day result={result} api={api} />
    </div>
  );
}

/** The day hash this drop belongs to: found, missing, not published yet, unknown (cancelled), or failed. */
function Day({ result, api }: { result: Result; api: ApiClient }) {
  const t = useT("fairness");
  const day = dayOf(result);
  if (day === null || result.closedAt === null) {
    return <DayLine tone="neutral">{t("dayUnknown")}</DayLine>;
  }
  return <DayRoot result={result} day={day} closedAt={result.closedAt} api={api} />;
}

function DayRoot({
  result,
  day,
  closedAt,
  api,
}: {
  result: Result;
  day: string;
  closedAt: string;
  api: ApiClient;
}) {
  const t = useT("fairness");
  const tc = useT("common");
  const formatDate = useFormatDate();
  const root = useQuery(dailyRootQuery(api, day));

  let body: ReactNode;
  if (root.isPending) {
    body = (
      <p aria-busy="true" className="text-small text-text-2">
        {tc("busy")}
      </p>
    );
  } else if (root.isError) {
    body = (
      <div className="flex flex-col gap-2">
        <DayLine tone="warning">{t("dayFailed")}</DayLine>
        <Button
          variant="secondary"
          onClick={() => void root.refetch()}
          busy={root.isFetching}
          busyLabel={tc("busy")}
        >
          {tc("tryAgain")}
        </Button>
      </div>
    );
  } else if (root.data === null) {
    body = <DayLine tone="neutral">{t("dayPending")}</DayLine>;
  } else {
    const found = rootState(root.data, result) === "found";
    body = (
      <>
        <Hash value={root.data.rootHash} />
        <DayLine tone={found ? "ok" : "warning"}>{found ? t("dayFound") : t("dayMissing")}</DayLine>
      </>
    );
  }

  return (
    <div>
      <h3 className="text-small font-bold text-text-2">
        {t("dayTitle", { date: noBreak(formatDate(closedAt, "day")) })}
      </h3>
      {body}
    </div>
  );
}

function DayLine({ tone, children }: { tone: "ok" | "warning" | "neutral"; children: ReactNode }) {
  const color = tone === "ok" ? "text-leading" : tone === "warning" ? "text-outbid" : "text-text-2";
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
 * The files and the verifier commands (plan D5, D7). The commands are shell text, not copy: never translated. `--final`
 * always, with this drop's final hash (0.12.0: without it an OK isn't anchored). Without a final hash yet (the drop
 * runs) only the files.
 */
function Check({
  result,
  dropId,
  links,
}: {
  result: Result | null;
  dropId: string;
  links: PublicLinks;
}) {
  const t = useT("fairness");
  const titleId = useId();
  const day = result ? dayOf(result) : null;
  const files: { href: string; label: string }[] = [
    { href: links.logCsv(dropId), label: t("linkCsv") },
    { href: links.dropTerms(dropId), label: t("linkTerms") },
    ...(day ? [{ href: links.dailyRoot(day), label: t("linkDay") }] : []),
  ];
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-2 rounded-card bg-white p-4">
      <h3 id={titleId} className="text-title text-indigo">
        {t("checkTitle")}
      </h3>
      <p className="text-body text-text-3">{t("checkIntro")}</p>
      <ul className="flex flex-col">
        {files.map((file) => (
          <li key={file.href} className="border-b border-line last:border-0">
            <a
              href={file.href}
              rel="noopener noreferrer"
              className="flex min-h-12 items-center text-body text-link underline focus-visible:outline-2 focus-visible:outline-indigo"
            >
              {file.label}
            </a>
          </li>
        ))}
      </ul>
      {result?.finalHash ? (
        <>
          <Command>{`python verify_hash_chain.py log.csv --terms drop.json --final ${result.finalHash}`}</Command>
          {day ? <Command>{"python verify_daily_root.py root.json"}</Command> : null}
          <p className="text-small text-text-2">{t("checkFinal")}</p>
        </>
      ) : null}
    </section>
  );
}

function Command({ children }: { children: string }) {
  return (
    <pre
      lang="en"
      translate="no"
      className="rounded-chip bg-surface p-2 font-mono text-small wrap-anywhere whitespace-pre-wrap text-text-3"
    >
      <code>{children}</code>
    </pre>
  );
}

/**
 * The bid rows (`GET /drops/{dropId}/bids`, 100 a page, oldest first): `#seq`, the bidder's handle as hashed, the bid's
 * number for that bidder, the server's time in Addis, and the API's `phoneMask` or "number hidden" (rule 9).
 */
function Bids({ dropId, api }: { dropId: string; api: ApiClient }) {
  const t = useT();
  const formatDate = useFormatDate();
  const log = useInfiniteQuery(bidLogQuery(api, dropId));

  if (log.isPending) return <States state="loading" count={1} />;
  if (!log.data) {
    const retry = () => void log.refetch();
    return toProblem(log.error).code === "NETWORK" ? (
      <States state="offline" onRetry={retry} retryBusy={log.isFetching} />
    ) : (
      <GenericError onRetry={retry} busy={log.isFetching} />
    );
  }

  const rows = log.data.pages.flatMap((page) => page.items);
  if (rows.length === 0) {
    return (
      <p className="rounded-card bg-white p-4 text-body text-text-2">{t("fairness.noBids")}</p>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <ol aria-labelledby="drop-log-title" className="rounded-card bg-white px-4">
        {rows.map((bid) => (
          <li key={bid.seq} className="border-b border-line py-2 last:border-0">
            <p className="flex flex-wrap items-baseline gap-x-2 text-body">
              <span lang="en" translate="no" className="text-text-2">
                {t("fairness.seq", { seq: bid.seq })}
              </span>
              <span className="font-bold break-all text-indigo">{bid.handle}</span>
              <span className="text-text-3">{t("detail.feeBid", { n: bid.bidNumber })}</span>
            </p>
            {/* Two lines in every row, so a short mask doesn't jump up beside the time. */}
            <p className="text-small text-text-2">{formatDate(bid.acceptedAt, "time")}</p>
            <p className="text-small text-text-2">
              {noBreak(shownMask(bid.phoneMask) ?? t("live.verified"))}
            </p>
          </li>
        ))}
      </ol>
      {log.isFetchNextPageError ? (
        <p role="alert" className="text-small text-outbid">
          {t("fairness.moreFailed")}
        </p>
      ) : null}
      {log.hasNextPage ? (
        <Button
          variant="secondary"
          onClick={() => void log.fetchNextPage()}
          busy={log.isFetchingNextPage}
          busyLabel={t("common.busy")}
        >
          {t("fairness.showMore")}
        </Button>
      ) : null}
    </div>
  );
}
