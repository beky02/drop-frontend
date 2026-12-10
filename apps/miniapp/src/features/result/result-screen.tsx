"use client";

// G4 the result, V2 (F29a; boards.md §2, §3 with the V2 look): one honest result for every player. Won only from the
// server's `mine.won`; every amount from `DropResult`, the drop and the wallet, formatted at render. Lost: the share card,
// How it was won, Your result. Won: the rows and the claim. Cancelled (and a POSTPONED result: the owner, 28 Nov 2026):
// the refund. No winner: no refund (O7). Not decided yet: said so, and asked again, less often after half a minute.
import {
  FINAL_GC_MS,
  dropQuery,
  latestBidsQuery,
  meQuery,
  resultQuery,
  toProblem,
  walletQuery,
  type ApiClient,
  type Schemas,
  WALLET_STALE_MS,
} from "@drop/api";
import { useDateLine, useFormatEtb, useT } from "@drop/i18n";
import { States, noBreak, useNow } from "@drop/ui";
import {
  Avatar,
  BackBar,
  Button,
  EmptyState,
  Photo,
  Skeleton,
  SupportRow,
  TrophyIcon,
} from "@drop/ui/kit";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { Suspense, useRef, type ReactNode } from "react";
import { GenericError } from "../../components/generic-error";
import { useConfig } from "../../config/use-config";
import { api as appApi, session as appSession } from "../../lib/api";
import { dropHref, helpHref } from "../../lib/links";
import type { Session } from "../../lib/session";
import { useDropId } from "../../lib/use-drop-id";
import { useStaleUntilReadHere } from "../../lib/use-read-here";
import { useSettledSession } from "../../lib/use-settled-session";
import { ShellLink } from "../../shell/shell-link";
import { useToasts } from "../../state/toasts";
import { copyDropLink, dropShareUrl } from "../share/share-link";
import { HowItWasWon } from "./components/how-it-was-won";
import { ShareCard } from "./components/share-card";
import { bidSpendSantim, resultView, type ResultView } from "./result-view";
import { BackLink } from "../../lib/back";
import { isFreeEntry } from "../join/entry-label";
import { DropLookupError } from "../../components/drop-lookup-error";
import { LazyBoundary } from "../../components/lazy-boundary";
import { reportDesktopFailure, useDesktopFailed } from "../../shell/desktop-pages";
import { useDesktopLayout, useDesktopLoading } from "../../shell/use-desktop";
import { LazyDesktopResult } from "./desktop/desktop-result-lazy";
import { ResultSkeleton } from "./desktop/result-skeleton";

export interface ResultDeps {
  api?: ApiClient;
  session?: Session;
}
type Deps = Required<ResultDeps>;

/**
 * A result not decided yet is asked again this often for half a minute (F08a D3), with this screen's jitter (F75 D8:
 * screens that land together don't ask together)…
 */
export const PENDING_REFETCH_MS = 3_000;
/** …then this often, with up to {@link PENDING_JITTER_MS} of jitter, so a crowd of rooms doesn't ask in step (P2). */
export const PENDING_SLOW_MS = 10_000;
export const PENDING_JITTER_MS = 2_000;
const PENDING_FAST_FOR_MS = 30_000;

/** A drop that is over: its read's other fields (the product, the fee, the code) don't change any more (F75 D6). */
const OVER: ReadonlySet<string> = new Set([
  "CLOSED",
  "AWARDED",
  "NO_WINNER",
  "FULFILLED",
  "FORFEITED",
  "CANCELLED",
  "POSTPONED",
]);
const isOver = (status: string | undefined) => status !== undefined && OVER.has(status);

/** An in-app link from `dropHref` (null: no drop to link) as the kit's path; the drops list when there is none. */
const inApp = (href: string | null): `/${string}` =>
  href !== null && href.startsWith("/") ? (href as `/${string}`) : "/drops/";

/** `/drop/result?code=`, an old `?id=` sent on to it (F41; static export: read with `useSearchParams` inside `<Suspense>`). */
export function ResultRoute(deps: ResultDeps) {
  return (
    <Suspense fallback={<ResultLoadingPage />}>
      <ResultFromUrl {...deps} />
    </Suspense>
  );
}

function ResultFromUrl({ api = appApi, session = appSession }: ResultDeps) {
  const drop = useDropId(api);
  if (drop.kind === "resolving") return <ResultLoadingPage />;
  if (drop.kind === "error") {
    return (
      <ResultShell>
        <DropLookupError drop={drop} />
      </ResultShell>
    );
  }
  if (drop.kind !== "id") return <ResultNotFound />;
  return <ResultScreen key={drop.id} dropId={drop.id} api={api} session={session} />;
}

function ResultShell({
  children,
  right,
  announce,
  desktopHidden = false,
}: {
  children: ReactNode;
  right?: ReactNode;
  /** The decided outcome's headline, read once it lands: the region is there from the loading state on (F08a). */
  announce?: string;
  /** Hidden from 1024 px, where the desktop page (or its skeleton) shows (F107). */
  desktopHidden?: boolean;
}) {
  const t = useT("result");
  return (
    <main
      className={`mx-auto flex min-h-dvh max-w-md flex-col bg-paper ${desktopHidden ? "lg:hidden" : ""}`}
    >
      <BackBar title={t("title")} backTo="/me/drops/" right={right} Link={BackLink} />
      <p data-outcome aria-live="polite" className="sr-only">
        {announce ?? ""}
      </p>
      <div className="flex flex-col gap-s-6 px-page-x pt-s-4 pb-s-9">{children}</div>
    </main>
  );
}

/**
 * The phone page from 360 px, hidden from 1024 px where the desktop page shows (F107); while `loading`, the desktop
 * page's skeleton beside it (CSS, before the width is known: F98's rule, desktop-shaped from the first paint). After a
 * desktop chunk failed, the phone page at every width. One component for the loading and the decided page, so the
 * outcome's live region in the shell stays the same node when the outcome lands (F08a).
 */
function ResultPage({
  children,
  announce,
  loading = false,
}: {
  children: ReactNode;
  announce?: string;
  loading?: boolean;
}) {
  const desktopLoading = useDesktopLoading();
  const failed = useDesktopFailed();
  return (
    <>
      <ResultShell announce={announce} desktopHidden={!failed}>
        {children}
      </ResultShell>
      {loading && desktopLoading ? (
        <div className="hidden lg:block">
          <ResultSkeleton />
        </div>
      ) : null}
    </>
  );
}

/** The loading state (the route's first paint, the code's lookup, the reads). */
function ResultLoadingPage() {
  return (
    <ResultPage loading>
      <ResultLoading />
    </ResultPage>
  );
}

function ResultLoading() {
  return (
    <div aria-busy="true" className="flex flex-col gap-s-6">
      <Skeleton className="h-50 rounded-v2-card" />
      <Skeleton className="h-6 w-2/3" />
      <Skeleton className="h-80 rounded-sheet" />
    </div>
  );
}

function ResultNotFound() {
  const t = useT();
  return (
    <ResultShell>
      <EmptyState
        title={t("detail.notFound")}
        cta={
          <Button href="/drops/" Link={ShellLink}>
            {t("states.nextDrops")}
          </Button>
        }
      />
    </ResultShell>
  );
}

function ResultScreen({ dropId, api, session }: { dropId: string } & Deps) {
  const { settled, signedIn } = useSettledSession(session);
  const queryClient = useQueryClient();
  const t = useT("result");
  const states = useT("resultStates");
  const desktop = useDesktopLayout();
  const dropOptions = dropQuery(api, dropId);
  const resultOptions = resultQuery(api, dropId, signedIn);
  /** When this screen first asked again, and its jitter (picked once, so the interval stays steady: review L5). */
  const pacing = useRef<{ first: number | null; jitter: number | null }>({
    first: null,
    jitter: null,
  });
  // Not decided while the drop runs: both reads are asked again, so the result lands and the pending line follows the
  // drop (paused, resumed, closed: review L1) — every 3 s for half a minute, then every 10 s, each plus this screen's
  // jitter (F75 D8: never faster than before).
  const askAgainIn = (): number | false => {
    const data = queryClient.getQueryData(resultOptions.queryKey);
    const status = queryClient.getQueryData(dropOptions.queryKey)?.status;
    const shown = data !== undefined && status ? resultView(data, status) : null;
    if (shown?.kind !== "pending" || !shown.polling) return false;
    const now = Date.now();
    pacing.current.first ??= now;
    pacing.current.jitter ??= Math.floor(Math.random() * PENDING_JITTER_MS);
    const every =
      now - pacing.current.first < PENDING_FAST_FOR_MS ? PENDING_REFETCH_MS : PENDING_SLOW_MS;
    return every + pacing.current.jitter;
  };
  // An ended drop and its result are read once per session (F75 D6, R8): kept an hour, and the drop read on mount only
  // while it isn't over (after a close, its status is the socket's, F71). The result's own lifetime says when it is read
  // again.
  const drop = useQuery({
    ...dropOptions,
    enabled: settled,
    refetchInterval: askAgainIn,
    refetchOnMount: (query) => !isOver(query.state.data?.status),
    gcTime: FINAL_GC_MS,
  });
  const result = useQuery({ ...resultOptions, enabled: settled, refetchInterval: askAgainIn });
  const view =
    result.data !== undefined && drop.data ? resultView(result.data, drop.data.status) : null;
  // The last beats (public): only the phone's lost view tells them, and only with a winning bid (review Q4). The desktop
  // board doesn't show them, so it doesn't read them (F107 review Q1: no read at the shared end moment it won't use);
  // after a failed desktop chunk `desktop` is false and the phone page reads them.
  const latest = useQuery({
    ...latestBidsQuery(api, dropId),
    enabled: settled && !desktop && view?.kind === "lost" && Boolean(result.data?.winningBid),
  });

  const failed = result.isError ? result.error : drop.isError ? drop.error : null;
  if (view === null || !drop.data || result.data === undefined) {
    if (failed) {
      const code = toProblem(failed).code;
      // A drop that doesn't exist (or an id the API refuses): not available, never a Try again that can't work (Q1).
      if (code === "NOT_FOUND" || code === "VALIDATION") return <ResultNotFound />;
      // Try again reads what failed, and waits while it does (review Q10).
      const retry = () => {
        if (drop.isError) void drop.refetch();
        if (result.isError) void result.refetch();
      };
      const busy = result.isFetching || drop.isFetching;
      return (
        <ResultShell>
          {code === "NETWORK" ? (
            <States state="offline" onRetry={retry} retryBusy={busy} />
          ) : (
            <GenericError onRetry={retry} busy={busy} />
          )}
        </ResultShell>
      );
    }
    return (
      <ResultPage loading>
        <ResultLoading />
      </ResultPage>
    );
  }
  const announce =
    view.kind === "lost"
      ? t("won", { handle: view.winnerHandle })
      : view.kind === "won"
        ? states("wonTitle", { product: drop.data.product.name })
        : view.kind === "cancelled"
          ? states("cancelTitle")
          : view.kind === "noWinner"
            ? states("noTitle")
            : undefined; // pending says so in its own status region
  const outcome = (
    <Outcome
      view={view}
      drop={drop.data}
      result={result.data}
      latest={latest.data?.items ?? null}
      api={api}
      session={session}
    />
  );
  // From 1024 px the desktop boards (their own chunk; the phone page if it can't load), fed what this screen read: the
  // reads, their polling and the decided view stay here (F107).
  if (desktop) {
    return (
      <LazyBoundary
        fallback={<ResultShell announce={announce}>{outcome}</ResultShell>}
        holding={<ResultSkeleton />}
        onFail={reportDesktopFailure}
      >
        <LazyDesktopResult
          view={view}
          drop={drop.data}
          result={result.data}
          api={api}
          session={session}
          announce={announce}
          support={drop.data.code ? <ResultSupport code={drop.data.code} /> : null}
          phoneBody={
            view.kind === "won" || view.kind === "lost" ? null : (
              <Outcome
                view={view}
                drop={drop.data}
                result={result.data}
                latest={null}
                api={api}
                session={session}
                bare
              />
            )
          }
        />
      </LazyBoundary>
    );
  }
  return <ResultPage announce={announce}>{outcome}</ResultPage>;
}

/** The support row (the drop's code, Help naming it: I5, F34c), under the outcome; none without a code. */
function ResultSupport({ code }: { code: string | null }) {
  const router = useRouter();
  const t = useT("result");
  if (!code) return null;
  return (
    <SupportRow
      code={code}
      sub={t("problemSub", { code })}
      helpHref={helpHref(code)}
      navigate={(href) => router.push(href)}
    />
  );
}

function Outcome({
  view,
  drop,
  result,
  latest,
  api,
  session,
  bare = false,
}: {
  view: ResultView;
  drop: Schemas["DropDetail"];
  result: Schemas["DropResult"] | null;
  latest: readonly Schemas["PublicBid"][] | null;
  /** Without the support row: the desktop page draws it in its aside (F107 plan D15). */
  bare?: boolean;
} & Deps) {
  const support = bare ? null : <ResultSupport code={drop.code ?? null} />;
  switch (view.kind) {
    case "pending":
      return <PendingBody view={view} />;
    case "noWinner":
      return (
        <>
          <NoWinnerBody drop={drop} result={result!} />
          {support}
        </>
      );
    case "cancelled":
      return (
        <>
          <RefundBody view={view} drop={drop} result={result!} api={api} session={session} />
          {support}
        </>
      );
    case "won":
      return (
        <>
          <WonBody view={view} drop={drop} result={result!} />
          {support}
        </>
      );
    case "lost":
      return (
        <>
          <LostBody
            view={view}
            drop={drop}
            result={result!}
            latest={latest}
            api={api}
            session={session}
          />
          {support}
        </>
      );
  }
}

/** The board's ENDED pill (boards.md §2.4: #3D3D5C, white, the flag; §7.1.9 settled for the board, review D3). */
function EndedPill() {
  const t = useT("result");
  return (
    <span className="inline-flex h-7 items-center gap-s-2 rounded-pill bg-text-2 px-s-4 text-micro font-bold text-white">
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className="size-3.25 fill-none stroke-current stroke-2"
        strokeLinejoin="round"
      >
        <path d="M5 21V4h11l-2 4 2 4H5" />
      </svg>
      {t("ended")}
    </span>
  );
}

/**
 * The product's photo with its pill (boards.md §2.4: ENDED unless the view brings its own, or `null` for none), then its
 * name and when it ended (§2.5). Every variant opens with it, so each says which drop it is about (review D2).
 */
function Hero({
  drop,
  result,
  badge,
}: {
  drop: Schemas["DropDetail"];
  result: Schemas["DropResult"];
  badge?: ReactNode | null;
}) {
  const t = useT("result");
  const dateLine = useDateLine();
  // The shared minute ticker: "today" / "yesterday" move on with the day; none before it has ticked (hydration).
  const now = useNow(60_000);
  const endedAt = result.endedAt ?? result.closedAt;
  const photo = drop.product.imageMedium ?? drop.product.image;
  let ended: string | null = null;
  if (endedAt && now !== null) {
    const plain = dateLine(endedAt, now);
    const full = dateLine(endedAt, now, { ethiopian: true });
    const ethiopian = full.startsWith(plain)
      ? full.slice(plain.length).replace(/^\s*·\s*/, "")
      : "";
    ended = t("endedAt", { date: plain, ethiopian });
  }
  return (
    <div className="flex flex-col">
      <div className="relative flex h-50 items-center justify-center overflow-hidden rounded-v2-card bg-line-soft">
        {photo ? <Photo src={photo} alt="" className="h-36 w-auto object-contain" /> : null}
        {badge === null ? null : (
          <span className="absolute top-s-4 left-s-4">{badge ?? <EndedPill />}</span>
        )}
      </div>
      <h2 className="mt-s-5 text-h3 text-text">{drop.product.name}</h2>
      {ended ? <p className="mt-s-2 text-caption text-text-3">{ended}</p> : null}
    </div>
  );
}

function LostBody({
  view,
  drop,
  result,
  latest,
  api,
  session,
}: {
  view: Extract<ResultView, { kind: "lost" }>;
  drop: Schemas["DropDetail"];
  result: Schemas["DropResult"];
  latest: readonly Schemas["PublicBid"][] | null;
} & Deps) {
  const detail = useT("detail");
  const push = useToasts((state) => state.push);
  // The share page from `/config` and the code (contract 0.13.14): signed out too, no read (review C1).
  // The cached copy, read only without one (F75 D5: the result opens after a close for every player within seconds).
  const shareUrl = dropShareUrl(
    useConfig(api, { readOnMount: false }).links.shareHost,
    drop.code ?? null,
  );
  const onCopy = shareUrl
    ? () => {
        void copyDropLink(shareUrl).then((outcome) =>
          push(
            outcome === "copied"
              ? { title: detail("copied") }
              : { title: detail("shareFailed"), tone: "error" },
          ),
        );
      }
    : null;
  return (
    <>
      <Hero drop={drop} result={result} />
      <ShareCard
        onCopy={onCopy}
        data={{
          code: drop.code ?? null,
          winnerHandle: view.winnerHandle,
          winnerPhoneMask: result.winnerPhoneMask ?? null,
          referencePriceSantim: drop.product.referencePriceSantim ?? null,
          winnerSpentSantim: result.winnerSpentSantim ?? null,
          winnerBidsUsed: result.winnerBidsUsed ?? null,
          entryFeeSantim: drop.entryFeeSantim,
          totalBids: result.totalBids,
          bidderCount: result.bidderCount ?? null,
        }}
      />
      {result.winningBid && result.closedAt ? (
        <HowItWasWon
          winningBid={result.winningBid}
          winnerBidsUsed={result.winnerBidsUsed ?? null}
          closedAt={result.closedAt}
          latest={latest}
          bidsHref={inApp(dropHref("/drop/bids", { id: drop.id, code: drop.code ?? null }))}
          Link={ShellLink}
        />
      ) : null}
      {result.mine ? (
        <YourResult
          mine={result.mine}
          entryFeeSantim={drop.entryFeeSantim}
          totalBids={result.totalBids}
          api={api}
          session={session}
        />
      ) : null}
    </>
  );
}

/** Your result (boards.md §2.8): the user's bids and spend (`mine`), "Not this time", See next drops (F29a D5). */
function YourResult({
  mine,
  entryFeeSantim,
  totalBids,
  api,
  session,
}: {
  mine: NonNullable<Schemas["DropResult"]["mine"]>;
  entryFeeSantim: number;
  totalBids: number;
} & Deps) {
  const t = useT("result");
  const states = useT("resultStates");
  const formatEtb = useFormatEtb();
  const etb = (santim: number) => noBreak(formatEtb(santim));
  const { signedIn } = useSettledSession(session);
  // The avatar's handle: the cached `/me`, read only without one (F75 D5).
  const me = useQuery({ ...meQuery(api), enabled: signedIn, refetchOnMount: false });
  const bidSpend = bidSpendSantim(mine.spentSantim, entryFeeSantim);
  return (
    <section
      aria-labelledby="your-result"
      className="flex flex-col gap-s-5 rounded-v2-card bg-white px-s-6 py-s-5 inset-shadow-ring-1"
    >
      {/* The summary under the row, full width: beside the pill it ran to a dozen lines in Amharic at 360 px. */}
      <div className="flex items-center gap-s-5">
        <Avatar nickname={me.data?.handle ?? "?"} size="lg" decorative />
        <h2 id="your-result" className="min-w-0 flex-1 text-body-l font-bold text-text">
          {t("yours")}
        </h2>
        <span className="shrink-0 rounded-pill bg-disabled-bg px-s-4 py-s-1 text-micro font-bold text-text-2">
          {t("notThis")}
        </span>
      </div>
      <p data-your-result className="text-caption text-text-3 tabular-nums">
        {isFreeEntry(entryFeeSantim)
          ? states("lostSummaryFree", {
              bids: mine.bidsUsed,
              bidSpend: bidSpend === null ? "—" : etb(bidSpend),
              totalBids,
            })
          : states("lostSummary", {
              entry: etb(entryFeeSantim),
              bids: mine.bidsUsed,
              bidSpend: bidSpend === null ? "—" : etb(bidSpend),
              totalBids,
            })}
      </p>
      <Button href="/drops/" Link={ShellLink}>
        {t("next")}
      </Button>
    </section>
  );
}

/** D1 with the V2 look (boards.md §3.2, F29a D3): the winner badge, the rows (four), the claim or its status. */
function WonBody({
  view,
  drop,
  result,
}: {
  view: Extract<ResultView, { kind: "won" }>;
  drop: Schemas["DropDetail"];
  result: Schemas["DropResult"];
}) {
  const states = useT("resultStates");
  const claim = useT("claim");
  const formatEtb = useFormatEtb();
  const etb = (santim: number) => noBreak(formatEtb(santim));
  const mine = result.mine!;
  const bidSpend = bidSpendSantim(mine.spentSantim, drop.entryFeeSantim);
  const claimHref = inApp(
    view.next === "claim" ? dropHref("/claim", drop) : dropHref("/claim/status", drop),
  );
  const rows: [string, string, string?][] = [
    [
      states("entryLabel"),
      isFreeEntry(drop.entryFeeSantim) ? states("free") : etb(drop.entryFeeSantim),
    ],
    [states("yourBids"), `${mine.bidsUsed} · ${bidSpend === null ? "—" : etb(bidSpend)}`],
    [states("youSpent"), etb(mine.spentSantim)],
    [states("payForItem"), etb(0), "text-green-text"],
  ];
  return (
    <>
      <Hero
        drop={drop}
        result={result}
        badge={
          <span className="inline-flex h-7 items-center gap-s-2 rounded-pill bg-text px-s-4 text-micro font-bold text-white">
            <TrophyIcon className="size-3.5" />
            {states("winnerBadge")}
          </span>
        }
      />
      <h2 data-won className="text-h2 text-text">
        {states("wonTitle", { product: drop.product.name })}
      </h2>
      <dl className="rounded-v2-card bg-white px-s-6 py-s-1 inset-shadow-ring-1">
        {rows.map(([label, value, tone]) => (
          <div
            key={label}
            className="flex min-h-10 items-center justify-between gap-s-4 border-b border-line-soft text-body-s last:border-b-0"
          >
            <dt className="text-text-3">{label}</dt>
            <dd className={`font-bold tabular-nums ${tone ?? "text-text"}`}>{value}</dd>
          </div>
        ))}
      </dl>
      <Button href={claimHref} Link={ShellLink}>
        {view.next === "claim" ? states("claim") : claim("status")}
      </Button>
      <Button
        variant="link"
        href={inApp(dropHref("/drop/bids", { id: drop.id, code: drop.code ?? null }))}
        Link={ShellLink}
      >
        {states("log")}
      </Button>
    </>
  );
}

/** D3's undo and D4's stopwatch (boards.md §3.3, §3.4), decorative, in the kit's icon circle. */
function UndoIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="fill-none stroke-current stroke-2"
      strokeLinecap="round"
    >
      <path d="M3 12a9 9 0 1 0 3-6.7" />
      <path d="M3 4v5h5" />
    </svg>
  );
}
function StopwatchIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="fill-none stroke-current stroke-2"
      strokeLinecap="round"
    >
      <circle cx="12" cy="13" r="8" />
      <path d="M12 9v4l2 2M9 2h6" />
    </svg>
  );
}

/**
 * D3 with the V2 look (boards.md §3.3, §7.2): the drop, the reason (never for a POSTPONED result), the refund and the
 * balance now. No refund block unless the server refunded this user something (`0` with a session but no entry: M1).
 */
function RefundBody({
  view,
  drop,
  result,
  api,
  session,
}: {
  view: Extract<ResultView, { kind: "cancelled" }>;
  drop: Schemas["DropDetail"];
  result: Schemas["DropResult"];
} & Deps) {
  const t = useT("result");
  const states = useT("resultStates");
  const formatEtb = useFormatEtb();
  const etb = (santim: number) => noBreak(formatEtb(santim));
  const { signedIn } = useSettledSession(session);
  // D3's "Balance now" waits for a read made on this page (`isFetchedAfterMount`): counted from here, whatever the
  // header's copy, so it shows (F57b review M3: the wallet lives 5 min).
  const walletHereStale = useStaleUntilReadHere(WALLET_STALE_MS);
  const wallet = useQuery({ ...walletQuery(api), enabled: signedIn, staleTime: walletHereStale });
  const refunded =
    view.refundedSantim !== null && view.refundedSantim > 0 ? view.refundedSantim : null;
  return (
    <>
      <Hero drop={drop} result={result} badge={null} />
      <EmptyState
        icon={<UndoIcon />}
        title={states("cancelTitle")}
        body={!view.postponed && view.reason ? view.reason : undefined}
      />
      {refunded !== null ? (
        <div
          data-refund
          className="flex flex-col gap-s-4 rounded-sheet bg-green-tint p-s-6 tabular-nums"
        >
          <div className="flex items-center justify-between gap-s-4">
            <span className="text-caption text-green-text">{states("refund")}</span>
            <span className="text-h3 font-bold text-green-text">+{etb(refunded)}</span>
          </div>
          {/* The balance read after this screen opened, so it has the refund in it (never a cached figure: M4). */}
          {wallet.data && wallet.isFetchedAfterMount ? (
            <div
              data-balance-now
              className="flex items-center justify-between gap-s-4 border-t border-line pt-s-4 text-body-s"
            >
              <span className="text-green-text">{states("balance")}</span>
              <b className="text-text">{etb(wallet.data.balanceSantim)}</b>
            </div>
          ) : null}
          <p className="text-body-s text-text-2">{t("refunded", { amount: etb(refunded) })}</p>
        </div>
      ) : null}
      <Button href="/drops/" Link={ShellLink}>
        {t("next")}
      </Button>
    </>
  );
}

/** D4 with the V2 look (boards.md §3.4, §7.2, F29a D4): the drop, no winner, the approved body, no refund line (O7). */
function NoWinnerBody({
  drop,
  result,
}: {
  drop: Schemas["DropDetail"];
  result: Schemas["DropResult"];
}) {
  const t = useT("result");
  const states = useT("resultStates");
  return (
    <>
      <Hero drop={drop} result={result} />
      <EmptyState icon={<StopwatchIcon />} title={states("noTitle")} body={states("noBody")} />
      <Button href="/drops/" Link={ShellLink}>
        {t("next")}
      </Button>
    </>
  );
}

/** Not decided yet (F29a D8): "the result isn't in yet", the drop paused (`live.pausedStatus`), or not started. */
function PendingBody({ view }: { view: Extract<ResultView, { kind: "pending" }> }) {
  const t = useT("result");
  const live = useT("live");
  const body = view.paused
    ? live("pausedStatus")
    : view.ended
      ? live("endedStatus")
      : view.polling
        ? t("pendingLive")
        : t("pendingScheduled");
  return (
    <div role="status" aria-live="polite">
      <EmptyState title={t("pendingTitle")} body={body} />
    </div>
  );
}
