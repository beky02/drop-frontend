"use client";

// G5 the bid log (F31a; boards.md §1): every bid of a drop, newest first, 50 a page, "Load earlier bids" for the bids
// before the oldest shown. A finished drop's log is public; while it runs it is its players' (0.13.17): 401 and
// 403 NOT_REGISTERED show the join, never a partial log (F31 AC 2). The winning bid is the green card with its end note;
// prices from the drop's ladder, masks only as the API sends them.
import {
  FINAL_DROP_STATUSES,
  FINAL_GC_MS,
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
import {
  Avatar,
  BackBar,
  Button,
  EmptyState,
  MaskedPhone,
  Photo,
  SearchIcon,
  Skeleton,
  TrophyIcon,
  UserIcon,
  safePhoto,
} from "@drop/ui/kit";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { Suspense, type ReactNode } from "react";
import { GenericError } from "../../components/generic-error";
import { api as appApi, session as appSession } from "../../lib/api";
import { dropHref } from "../../lib/links";
import type { Session } from "../../lib/session";
import { useDropId } from "../../lib/use-drop-id";
import { useSettledSession } from "../../lib/use-settled-session";
import { ShellLink } from "../../shell/shell-link";
import { winningResetSeconds } from "./end-note";
import { BackLink } from "../../lib/back";
import { DropLookupError } from "../../components/drop-lookup-error";

export interface BidLogDeps {
  api?: ApiClient;
  session?: Session;
}
type Deps = Required<BidLogDeps>;

/** `/drop/bids?code=`, an old `?id=` sent on to it (F41; static export: read with `useSearchParams` inside `<Suspense>`). */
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
        <DropLookupError drop={drop} />
      </Shell>
    );
  }
  if (drop.kind !== "id") return <NotFound />;
  return <BidLog key={drop.id} dropId={drop.id} code={drop.code} api={api} session={session} />;
}

/** The page around every state: BackBar "Every bid" ← the drop's result (plan D1), the page's gutter. */
function Shell({ back, children }: { back: `/${string}`; children: ReactNode }) {
  const t = useT("bidLog");
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col bg-paper">
      <BackBar title={t("title")} backTo={back} Link={BackLink} />
      <div className="flex flex-col gap-s-4 px-page-x pt-s-2 pb-s-9">{children}</div>
    </main>
  );
}

function LogLoading() {
  return (
    <div aria-busy="true" className="flex flex-col gap-s-4">
      <div className="rounded-v2-card bg-white p-2.5">
        <Skeleton variant="row" />
      </div>
      <div className="rounded-v2-card bg-white px-s-4 py-s-2">
        <Skeleton variant="row" count={6} />
      </div>
    </div>
  );
}

function NotFound() {
  const t = useT();
  return (
    <Shell back="/drops/">
      <EmptyState
        icon={<SearchIcon />}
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

function BidLog({ dropId, code, api, session }: { dropId: string; code: string | null } & Deps) {
  const t = useT("bidLog");
  const { settled, signedIn } = useSettledSession(session);
  // An ended drop's log, the user's receipts in it and the drop itself are read once and kept an hour (F75 R8). The
  // drop is usually here already (by-code seeds it, the result screen holds it); until it answers, today's lifetimes.
  const queryClient = useQueryClient();
  const cached = queryClient.getQueryData(dropQuery(api, dropId).queryKey);
  const final = cached !== undefined && FINAL_DROP_STATUSES.has(cached.status);
  const drop = useQuery({
    ...dropQuery(api, dropId),
    enabled: settled,
    ...(final ? { gcTime: FINAL_GC_MS } : {}),
  });
  // The winner and the totals only (no `mine`, no refund): the shared, token-less answer (B31; F64 D1), or the result
  // screen's own answer when it has one ("See all bids": no second read, F75 D6). "(you)" comes from the user's own
  // `GET /drops/{id}/me` below.
  const theirs =
    signedIn && queryClient.getQueryData(resultQuery(api, dropId, true).queryKey) != null;
  const result = useQuery({ ...resultQuery(api, dropId, theirs), enabled: settled });
  // "(you)": the user's own seqs, the server's receipts (`MyDropState.bids`, 0.13.31; F51), never a guess by handle; an
  // API before 0.13.31 sends none, so no row says it.
  const mine = useQuery({ ...dropMeQuery(api, dropId, final), enabled: settled && signedIn });
  const log = useInfiniteQuery({
    ...bidPagesQuery(api, dropId, signedIn, final),
    enabled: settled,
  });
  const back = inApp(
    dropHref("/drop/result", { id: dropId, code: drop.data?.code ?? code }), // the page's code until the read (F41 L1)
    "/drops/",
  );

  // Any of the three reads that failed with nothing to show (review Q1, Q2): the log's first (its 401/403 decide the
  // screen), then the drop's, then the result's (an ended drop's winner and total; a running drop's is null, never an
  // error). Each one's own retry.
  const failed =
    log.isError && !log.data
      ? log.error
      : drop.isError && !drop.data
        ? drop.error
        : result.isError && result.data === undefined
          ? result.error
          : null;
  if (failed) {
    const problem = toProblem(failed);
    const retry = () => {
      if (drop.isError) void drop.refetch();
      if (result.isError) void result.refetch();
      if (log.isError) void log.refetch();
    };
    const busy = log.isFetching || drop.isFetching || result.isFetching;
    if (problem.code === "NOT_FOUND" || problem.code === "VALIDATION") return <NotFound />;
    return (
      <Shell back={back}>
        {problem.code === "UNAUTHENTICATED" || problem.code === "NOT_REGISTERED" ? (
          <>
            {drop.data ? <Header drop={drop.data} result={null} /> : null}
            <LiveGate drop={drop.data ?? null} />
          </>
        ) : problem.code === "FORBIDDEN" ? (
          <AccountPaused />
        ) : problem.code === "NETWORK" ? (
          <States state="offline" onRetry={retry} retryBusy={busy} />
        ) : (
          <GenericError onRetry={retry} busy={busy} />
        )}
      </Shell>
    );
  }
  // The result too (null while the drop runs): a finished drop never shows its log without its winner (review Q2).
  if (!drop.data || !log.data || result.data === undefined) {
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
  // http(s) or a data image only (the kit's rule; review SEC2).
  const photo = safePhoto(drop.product.imageSmall ?? drop.product.image);
  return (
    <div className="flex items-center gap-s-4 rounded-v2-card bg-white p-2.5">
      <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-md bg-stage">
        {photo ? <Photo src={photo} alt="" className="h-12 w-auto object-contain" /> : null}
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
  return <EmptyState icon={<TrophyIcon />} title={t("noBids")} />;
}

/**
 * A running drop's log for someone not in it (401, 403 NOT_REGISTERED; the drop is LIVE or PAUSED): the drop's live join
 * with its price and the live warning under it, as Detail's bar (money-copy `joinLive` + `liveWarn`, rule 7; review
 * M7). Joining closed (`joinOpen` false: a paused drop) → no priced button (review M2), as the drop cards.
 */
function LiveGate({ drop }: { drop: Schemas["DropDetail"] | null }) {
  const t = useT();
  const formatEtb = useFormatEtb();
  const join =
    drop && drop.joinOpen !== false
      ? dropHref("/drop", { id: drop.id, code: drop.code }, { sheet: "join" })
      : null;
  return (
    <div data-live-gate>
      <EmptyState
        icon={<UserIcon />}
        title={t("bidLog.liveGate")}
        cta={
          drop && join ? (
            <Button href={inApp(join, "/drops/")} Link={ShellLink}>
              {drop.entryFeeSantim === 0
                ? t("home.joinFree")
                : t("dropDetail.joinLive", { entry: noBreak(formatEtb(drop.entryFeeSantim)) })}
            </Button>
          ) : undefined
        }
        secondary={
          drop && join ? (
            <p className="text-caption text-red-text">{t("dropDetail.liveWarn")}</p>
          ) : undefined
        }
      />
    </div>
  );
}

/** 403 FORBIDDEN: the account can't (the existing paused-account line; the sync's review C8). */
function AccountPaused() {
  const t = useT("states");
  return <EmptyState icon={<UserIcon />} title={t("excludedBody")} />;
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
  // The result's total once the drop ended; while it runs (no result) the newest bid's seq, which is the drop's bid count
  // when the page was read (the contract: `seq` runs 1… per drop, the last is `totalBids`; review Q2, L3).
  const total = result?.totalBids ?? rows[0]?.seq ?? rows.length;
  const winningSeq = result?.winningBid?.seq ?? null;
  return (
    <>
      <section aria-labelledby="bid-log" className="rounded-v2-card bg-white px-s-4 pb-1">
        <div className="flex min-h-11 items-center justify-between gap-s-3 py-s-2">
          <h2 id="bid-log" className="text-body-s font-bold text-text">
            {t("listTitle", { shown: rows.length, total })}
          </h2>
          <span className="text-micro text-text-3">{t("listSub")}</span>
        </div>
        <ol className="flex flex-col">
          {rows.map((bid, index) =>
            bid.seq === winningSeq ? (
              <WinnerCard
                key={bid.seq}
                bid={bid}
                drop={drop}
                closedAt={result?.closedAt ?? null}
                mine={mySeqs.has(bid.seq)}
              />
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
  closedAt,
  mine,
}: {
  bid: Schemas["PublicBid"];
  drop: Schemas["DropDetail"];
  closedAt: string | null;
  mine: boolean;
}) {
  const t = useT("bidLog");
  const seconds = winningResetSeconds({
    startAt: drop.startAt,
    acceptedAt: bid.acceptedAt,
    closedAt,
    phases: drop.phases,
  });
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
