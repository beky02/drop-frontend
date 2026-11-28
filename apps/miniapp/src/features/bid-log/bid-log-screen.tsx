"use client";

// G5 the bid log (F31a; boards.md §1): every bid of a drop, newest first, 50 a page, "Load earlier bids" for the bids
// before the oldest shown. A finished drop's log is public; while it runs it is its players' (0.13.17): 401 and
// 403 NOT_REGISTERED show the join, never a partial log (F31 AC 2). The winning bid is the green card with its end note;
// prices from the drop's ladder, masks only as the API sends them.
import {
  bidPagesQuery,
  dropMeQuery,
  dropQuery,
  resultQuery,
  toProblem,
  type ApiClient,
  type Schemas,
} from "@drop/api";
import { useDateLine, useFormatDate, useFormatEtb, useT } from "@drop/i18n";
import { States, noBreak, useNow } from "@drop/ui";
import { Avatar, BackBar, Button, EmptyState, MaskedPhone, Skeleton } from "@drop/ui/kit";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { Suspense, type ReactNode } from "react";
import { GenericError } from "../../components/generic-error";
import { api as appApi, session as appSession } from "../../lib/api";
import { dropHref } from "../../lib/links";
import type { Session } from "../../lib/session";
import { useDropId } from "../../lib/use-drop-id";
import { useSettledSession } from "../../lib/use-settled-session";
import { ShellLink } from "../../shell/shell-link";
import { winningResetSeconds } from "./end-note";

export interface BidLogDeps {
  api?: ApiClient;
  session?: Session;
}
type Deps = Required<BidLogDeps>;

/** `/drop/bids?code=` or `?id=` (static export: read with `useSearchParams` inside `<Suspense>`). */
export function BidLogRoute(deps: BidLogDeps) {
  return (
    <Suspense
      fallback={
        <Shell back="/drops/">
          <LogLoading />
        </Shell>
      }
    >
      <BidLogFromUrl {...deps} />
    </Suspense>
  );
}

function BidLogFromUrl({ api = appApi, session = appSession }: BidLogDeps) {
  const drop = useDropId(api);
  if (drop.kind === "resolving") {
    return (
      <Shell back="/drops/">
        <LogLoading />
      </Shell>
    );
  }
  if (drop.kind === "error") {
    return (
      <Shell back="/drops/">
        <GenericError onRetry={drop.retry} busy={false} />
      </Shell>
    );
  }
  if (drop.kind !== "id") return <NotFound />;
  return <BidLog key={drop.id} dropId={drop.id} api={api} session={session} />;
}

/** The page around every state: BackBar "Every bid" ← the drop's result (plan D1), the page's gutter. */
function Shell({ back, children }: { back: `/${string}`; children: ReactNode }) {
  const t = useT("bidLog");
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col bg-paper">
      <BackBar title={t("title")} backTo={back} Link={ShellLink} />
      <div className="flex flex-col gap-s-4 px-page-x pt-s-2 pb-s-9">{children}</div>
    </main>
  );
}

function LogLoading() {
  return (
    <div aria-busy="true" className="flex flex-col gap-s-4">
      <Skeleton className="h-19 rounded-v2-card" />
      <Skeleton className="h-96 rounded-v2-card" />
    </div>
  );
}

function NotFound() {
  const t = useT();
  return (
    <Shell back="/drops/">
      <EmptyState
        title={t("detail.notFound")}
        cta={
          <Button href="/drops/" Link={ShellLink}>
            {t("states.nextDrops")}
          </Button>
        }
      />
    </Shell>
  );
}

const inApp = (href: string | null, fallback: `/${string}`): `/${string}` =>
  href !== null && href.startsWith("/") ? (href as `/${string}`) : fallback;

function BidLog({ dropId, api, session }: { dropId: string } & Deps) {
  const t = useT("bidLog");
  const { settled, signedIn } = useSettledSession(session);
  const drop = useQuery({ ...dropQuery(api, dropId, signedIn), enabled: settled });
  const result = useQuery({ ...resultQuery(api, dropId, signedIn), enabled: settled });
  // "(you)": the user's own seqs (`MyDropState.bids`, B23b: the mock sends them; the server doesn't yet).
  const mine = useQuery({ ...dropMeQuery(api, dropId), enabled: settled && signedIn });
  const log = useInfiniteQuery({ ...bidPagesQuery(api, dropId, signedIn), enabled: settled });
  const back = inApp(
    dropHref("/drop/result", { id: dropId, code: drop.data?.code ?? null }),
    "/drops/",
  );

  const failed = log.isError ? log.error : drop.isError ? drop.error : null;
  if (failed && !log.data) {
    const problem = toProblem(failed);
    const retry = () => {
      if (drop.isError) void drop.refetch();
      if (log.isError) void log.refetch();
    };
    if (problem.code === "NOT_FOUND" || problem.code === "VALIDATION") return <NotFound />;
    return (
      <Shell back={back}>
        {problem.code === "UNAUTHENTICATED" || problem.code === "NOT_REGISTERED" ? (
          <LiveGate drop={drop.data ?? null} />
        ) : problem.code === "FORBIDDEN" ? (
          <AccountPaused />
        ) : problem.code === "NETWORK" ? (
          <States state="offline" onRetry={retry} retryBusy={log.isFetching || drop.isFetching} />
        ) : (
          <GenericError onRetry={retry} busy={log.isFetching || drop.isFetching} />
        )}
      </Shell>
    );
  }
  if (!drop.data || !log.data) {
    return (
      <Shell back={back}>
        <LogLoading />
      </Shell>
    );
  }
  const rows = log.data.pages.flatMap((page) => page.items);
  const mySeqs = new Set((mine.data?.bids ?? []).map((bid) => bid.seq));
  return (
    <Shell back={back}>
      <Header drop={drop.data} result={result.data ?? null} />
      {rows.length === 0 ? (
        <NoBids />
      ) : (
        <LogList
          drop={drop.data}
          result={result.data ?? null}
          rows={rows}
          mySeqs={mySeqs}
          hasMore={log.hasNextPage}
          loadingMore={log.isFetchingNextPage}
          moreFailed={log.isFetchNextPageError}
          onMore={() => void log.fetchNextPage()}
        />
      )}
      <ShellLink
        href="/fairness/"
        className="flex min-h-12 items-center self-center text-caption font-bold text-link focus-ring"
      >
        {t("fair")}
        <span aria-hidden="true">&nbsp;›</span>
      </ShellLink>
    </Shell>
  );
}

/** The board's header card (boards.md §1.4): the product, then "{code} · Ended {date}" (the code alone before the end). */
function Header({
  drop,
  result,
}: {
  drop: Schemas["DropDetail"];
  result: Schemas["DropResult"] | null;
}) {
  const t = useT("bidLog");
  const dateLine = useDateLine();
  const now = useNow(60_000);
  const endedAt = result?.endedAt ?? result?.closedAt ?? null;
  const photo = drop.product.imageSmall ?? drop.product.image;
  return (
    <div className="flex items-center gap-s-4 rounded-v2-card bg-white p-2.5">
      <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-box bg-line-soft">
        {photo ? <img src={photo} alt="" className="h-12 w-auto object-contain" /> : null}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-body-l font-bold text-text">{drop.product.name}</p>
        <p data-ended className="text-micro text-text-3 tabular-nums">
          {endedAt && now !== null
            ? t("ended", { code: drop.code, date: dateLine(endedAt, now) })
            : drop.code}
        </p>
      </div>
    </div>
  );
}

function NoBids() {
  const t = useT("fairness");
  return <EmptyState title={t("noBids")} />;
}

/** A running drop's log for someone not in it (401, 403 NOT_REGISTERED): the join, with its price (rule 7). */
function LiveGate({ drop }: { drop: Schemas["DropDetail"] | null }) {
  const t = useT();
  const formatEtb = useFormatEtb();
  const join = drop ? dropHref("/drop", { id: drop.id, code: drop.code }, { sheet: "join" }) : null;
  return (
    <div data-live-gate>
      <EmptyState
        title={t("bidLog.liveGate")}
        cta={
          drop && join ? (
            <Button href={inApp(join, "/drops/")} Link={ShellLink}>
              {drop.entryFeeSantim === 0
                ? t("home.joinFree")
                : t("home.join", { fee: noBreak(formatEtb(drop.entryFeeSantim)) })}
            </Button>
          ) : undefined
        }
      />
    </div>
  );
}

/** 403 FORBIDDEN: the account can't (the existing paused-account line; the sync's review C8). */
function AccountPaused() {
  const t = useT("states");
  return <EmptyState title={t("excludedBody")} />;
}

function LogList({
  drop,
  result,
  rows,
  mySeqs,
  hasMore,
  loadingMore,
  moreFailed,
  onMore,
}: {
  drop: Schemas["DropDetail"];
  result: Schemas["DropResult"] | null;
  rows: Schemas["PublicBid"][];
  mySeqs: ReadonlySet<number>;
  hasMore: boolean;
  loadingMore: boolean;
  moreFailed: boolean;
  onMore: () => void;
}) {
  const t = useT("bidLog");
  const fairness = useT("fairness");
  const total = result?.totalBids ?? rows.length;
  const winningSeq = result?.winningBid?.seq ?? null;
  return (
    <>
      <section aria-labelledby="bid-log" className="rounded-v2-card bg-white px-s-4 pb-1">
        <div className="flex min-h-11 items-center justify-between gap-s-3">
          <h2 id="bid-log" className="text-body-s font-bold text-text">
            {t("listTitle", { shown: rows.length, total })}
          </h2>
          <span className="text-micro text-text-3">{t("listSub")}</span>
        </div>
        <ol className="flex flex-col">
          {rows.map((bid, index) =>
            bid.seq === winningSeq ? (
              <WinnerCard key={bid.seq} bid={bid} drop={drop} mine={mySeqs.has(bid.seq)} />
            ) : (
              <BidRow
                key={bid.seq}
                bid={bid}
                ladder={drop.ladderSantim}
                mine={mySeqs.has(bid.seq)}
                // No line right under the winner's card (boards §1.7).
                divided={index > 0 && rows[index - 1]!.seq !== winningSeq}
              />
            ),
          )}
        </ol>
      </section>
      {hasMore ? (
        <>
          {moreFailed ? (
            <p role="status" className="text-center text-caption text-red-text">
              {fairness("moreFailed")}
            </p>
          ) : null}
          <Button variant="quiet" onClick={onMore} loading={loadingMore}>
            {t("more")}
          </Button>
        </>
      ) : null}
    </>
  );
}

/** A row's lines (boards §1.7): the handle (+ "(you)", a tag), the mask, then #bidNumber · the fee, and the time. */
function RowBody({
  bid,
  ladder,
  mine,
  tag,
}: {
  bid: Schemas["PublicBid"];
  ladder: readonly number[];
  mine: boolean;
  tag?: ReactNode;
}) {
  const t = useT("bidLog");
  const formatEtb = useFormatEtb();
  const formatDate = useFormatDate();
  const fee = ladder[bid.bidNumber - 1];
  return (
    <>
      <Avatar nickname={bid.handle} size="md" decorative />
      <div className="min-w-0 flex-1">
        <p className="flex min-w-0 items-center gap-1.5">
          <b className="truncate text-body-s text-text">
            {bid.handle}
            {mine ? ` ${t("you")}` : null}
          </b>
          {tag}
        </p>
        <MaskedPhone
          phoneMask={bid.phoneMask ?? null}
          className="truncate text-micro text-text-3"
        />
      </div>
      <div className="w-23 shrink-0 text-right">
        <p className="text-body-s tabular-nums">
          <span className="text-micro text-text-3">#{bid.bidNumber} </span>
          <b data-fee className="text-text">
            {fee === undefined ? "—" : noBreak(formatEtb(fee))}
          </b>
        </p>
        <p className="text-micro text-text-3 tabular-nums">{formatDate(bid.acceptedAt, "time")}</p>
      </div>
    </>
  );
}

function BidRow({
  bid,
  ladder,
  mine,
  divided,
}: {
  bid: Schemas["PublicBid"];
  ladder: readonly number[];
  mine: boolean;
  divided: boolean;
}) {
  return (
    <li
      data-seq={bid.seq}
      className={`flex items-center gap-2.5 py-2.5 ${divided ? "border-t border-line-soft" : ""}`}
    >
      <RowBody bid={bid} ladder={ladder} mine={mine} />
    </li>
  );
}

/** The winning bid (boards §1.8): the green card, the yellow Winner tag (F31, plan D5), the end note. */
function WinnerCard({
  bid,
  drop,
  mine,
}: {
  bid: Schemas["PublicBid"];
  drop: Schemas["DropDetail"];
  mine: boolean;
}) {
  const t = useT("bidLog");
  const seconds = winningResetSeconds(drop.startAt, bid.acceptedAt, drop.phases);
  return (
    <li data-seq={bid.seq} data-winner className="-mx-1 mb-1.5 rounded-box bg-green-tint p-2.5">
      <div className="flex items-center gap-2.5">
        <RowBody
          bid={bid}
          ladder={drop.ladderSantim}
          mine={mine}
          tag={
            <span
              data-winner-tag
              className="inline-flex h-5.5 shrink-0 items-center rounded-pill bg-yellow-tint px-s-3 text-micro font-bold text-yellow-text"
            >
              {t("winner")}
            </span>
          }
        />
      </div>
      {seconds !== null ? (
        <p data-end-note className="mt-s-2 text-micro font-semibold text-green-text">
          {t("endNote", { seconds, handle: bid.handle })}
        </p>
      ) : null}
    </li>
  );
}
