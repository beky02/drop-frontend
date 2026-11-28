"use client";

// G4 the result, V2 (F29a; boards.md §2, §3 with the V2 look): one honest result for every player. Won only from the
// server's `mine.won`; every amount from `DropResult`, the drop and the wallet, formatted at render. Lost: the share card,
// How it was won, Your result. Won: the rows and the claim. Cancelled (and a POSTPONED result: the owner, 28 Nov 2026):
// the refund. No winner: no refund (O7). Not decided yet: said so, and asked again, less often after half a minute.
import {
  dropQuery,
  latestBidsQuery,
  meQuery,
  resultQuery,
  toProblem,
  walletQuery,
  type ApiClient,
  type Schemas,
} from "@drop/api";
import { useDateLine, useFormatEtb, useT } from "@drop/i18n";
import { States, noBreak, useNow } from "@drop/ui";
import {
  Avatar,
  BackBar,
  Button,
  EmptyState,
  Skeleton,
  StatusPill,
  SupportRow,
  TrophyIcon,
} from "@drop/ui/kit";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { Suspense, useRef, type ReactNode } from "react";
import { GenericError } from "../../components/generic-error";
import { api as appApi, session as appSession } from "../../lib/api";
import { dropHref } from "../../lib/links";
import type { Session } from "../../lib/session";
import { useDropId } from "../../lib/use-drop-id";
import { useSettledSession } from "../../lib/use-settled-session";
import { ShellLink } from "../../shell/shell-link";
import { useToasts } from "../../state/toasts";
import { HowItWasWon } from "./components/how-it-was-won";
import { ShareCard, useCopyDropLink } from "./components/share-card";
import { resultView, type ResultView } from "./result-view";

export interface ResultDeps {
  api?: ApiClient;
  session?: Session;
}
type Deps = Required<ResultDeps>;

/** A result not decided yet is asked again this often for half a minute (F08a D3)… */
export const PENDING_REFETCH_MS = 3_000;
/** …then this often, with up to {@link PENDING_JITTER_MS} of jitter, so a crowd of rooms doesn't ask in step (P2). */
export const PENDING_SLOW_MS = 10_000;
export const PENDING_JITTER_MS = 2_000;
const PENDING_FAST_FOR_MS = 30_000;

/** An in-app link from `dropHref` (null: no drop to link) as the kit's path; the drops list when there is none. */
const inApp = (href: string | null): `/${string}` =>
  href !== null && href.startsWith("/") ? (href as `/${string}`) : "/drops/";

/** `/drop/result?code=` or `?id=` (static export: read with `useSearchParams` inside `<Suspense>`). */
export function ResultRoute(deps: ResultDeps) {
  return (
    <Suspense fallback={<ResultShell>{<ResultLoading />}</ResultShell>}>
      <ResultFromUrl {...deps} />
    </Suspense>
  );
}

function ResultFromUrl({ api = appApi, session = appSession }: ResultDeps) {
  const drop = useDropId(api);
  if (drop.kind === "resolving") {
    return (
      <ResultShell>
        <ResultLoading />
      </ResultShell>
    );
  }
  if (drop.kind === "error") {
    return (
      <ResultShell>
        <GenericError onRetry={drop.retry} busy={false} />
      </ResultShell>
    );
  }
  if (drop.kind !== "id") return <ResultNotFound />;
  return <ResultScreen key={drop.id} dropId={drop.id} api={api} session={session} />;
}

function ResultShell({ children, right }: { children: ReactNode; right?: ReactNode }) {
  const t = useT("result");
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col bg-paper">
      <BackBar title={t("title")} backTo="/me/drops/" right={right} Link={ShellLink} />
      <div className="flex flex-col gap-s-6 px-page-x pt-s-4 pb-s-9">{children}</div>
    </main>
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
  const firstAsk = useRef<number | null>(null);
  const drop = useQuery({ ...dropQuery(api, dropId, signedIn), enabled: settled });
  const result = useQuery({
    ...resultQuery(api, dropId, signedIn),
    enabled: settled,
    // Not decided while the drop runs: ask again until the server says how it ended (the view's own `running`).
    refetchInterval: (query) => {
      const data = query.state.data;
      const status = drop.data?.status;
      const shown = data !== undefined && status ? resultView(data, status) : null;
      if (shown?.kind !== "pending" || !shown.running) return false;
      const now = Date.now();
      firstAsk.current ??= now;
      if (now - firstAsk.current < PENDING_FAST_FOR_MS) return PENDING_REFETCH_MS;
      return PENDING_SLOW_MS + Math.floor(Math.random() * PENDING_JITTER_MS);
    },
  });
  const view =
    result.data !== undefined && drop.data ? resultView(result.data, drop.data.status) : null;
  const decided = view !== null && view.kind !== "pending";
  // The last beats (public, once the drop ended): only when there is a winning bid to tell.
  const latest = useQuery({
    ...latestBidsQuery(api, dropId),
    enabled: settled && decided && Boolean(result.data?.winningBid),
  });

  const failed = result.isError ? result.error : drop.isError ? drop.error : null;
  if (view === null || !drop.data || result.data === undefined) {
    if (failed) {
      const offline = toProblem(failed).code === "NETWORK";
      const retry = () => {
        void drop.refetch();
        void result.refetch();
      };
      return (
        <ResultShell>
          {offline ? (
            <States state="offline" onRetry={retry} />
          ) : (
            <GenericError onRetry={retry} busy={result.isFetching || drop.isFetching} />
          )}
        </ResultShell>
      );
    }
    return (
      <ResultShell>
        <ResultLoading />
      </ResultShell>
    );
  }
  return (
    <ResultShell>
      <Outcome
        view={view}
        drop={drop.data}
        result={result.data}
        latest={latest.data?.items ?? null}
        api={api}
        session={session}
      />
    </ResultShell>
  );
}

function Outcome({
  view,
  drop,
  result,
  latest,
  api,
  session,
}: {
  view: ResultView;
  drop: Schemas["DropDetail"];
  result: Schemas["DropResult"] | null;
  latest: readonly Schemas["PublicBid"][] | null;
} & Deps) {
  const router = useRouter();
  const t = useT("result");
  const code = drop.code ?? null;
  const support = code ? (
    <SupportRow
      code={code}
      sub={t("problemSub", { code })}
      navigate={(href) => router.push(href)}
    />
  ) : null;
  switch (view.kind) {
    case "pending":
      return <PendingBody view={view} />;
    case "noWinner":
      return (
        <>
          <NoWinnerBody />
          {support}
        </>
      );
    case "cancelled":
      return (
        <>
          <RefundBody view={view} api={api} session={session} />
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

/** The product's photo with the ENDED pill (boards.md §2.4), then its name and when it ended (§2.5). */
function Hero({
  drop,
  result,
  badge,
}: {
  drop: Schemas["DropDetail"];
  result: Schemas["DropResult"];
  badge?: ReactNode;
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
        {photo ? <img src={photo} alt="" className="h-36 w-auto object-contain" /> : null}
        <span className="absolute top-s-4 left-s-4">{badge ?? <StatusPill kind="ended" />}</span>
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
  const { signedIn } = useSettledSession(session);
  const copy = useCopyDropLink(drop.id, { api, enabled: signedIn });
  const push = useToasts((state) => state.push);
  const onCopy = () => {
    void copy().then((outcome) =>
      push(
        outcome === "copied"
          ? { title: detail("copied") }
          : { title: detail("shareFailed"), tone: "error" },
      ),
    );
  };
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
  const me = useQuery({ ...meQuery(api), enabled: signedIn });
  return (
    <section
      aria-labelledby="your-result"
      className="flex flex-col gap-s-5 rounded-v2-card bg-white px-s-6 py-s-5 inset-shadow-ring-1"
    >
      <div className="flex items-center gap-s-5">
        <Avatar nickname={me.data?.handle ?? "?"} size="lg" decorative />
        <div className="min-w-0 flex-1">
          <h2 id="your-result" className="text-body-l font-bold text-text">
            {t("yours")}
          </h2>
          <p data-your-result className="text-caption text-text-3 tabular-nums">
            {states("lostSummary", {
              entry: etb(entryFeeSantim),
              bids: mine.bidsUsed,
              bidSpend: etb(Math.max(0, mine.spentSantim - entryFeeSantim)),
              totalBids,
            })}
          </p>
        </div>
        <span className="shrink-0 rounded-pill bg-disabled-bg px-s-4 py-s-1 text-micro font-bold text-text-2">
          {t("notThis")}
        </span>
      </div>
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
  const bidSpend = Math.max(0, mine.spentSantim - drop.entryFeeSantim);
  const claimHref = inApp(
    view.next === "claim"
      ? dropHref("/claim", { id: drop.id, code: null })
      : dropHref("/claim/status", { id: drop.id, code: null }),
  );
  const rows: [string, string, string?][] = [
    [states("entryLabel"), etb(drop.entryFeeSantim)],
    [states("yourBids"), `${mine.bidsUsed} · ${etb(bidSpend)}`],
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

/** D3 with the V2 look (boards.md §3.3): the reason (never for a POSTPONED result), the refund, the balance now. */
function RefundBody({
  view,
  api,
  session,
}: {
  view: Extract<ResultView, { kind: "cancelled" }>;
} & Deps) {
  const t = useT("result");
  const states = useT("resultStates");
  const formatEtb = useFormatEtb();
  const etb = (santim: number) => noBreak(formatEtb(santim));
  const { signedIn } = useSettledSession(session);
  const wallet = useQuery({ ...walletQuery(api), enabled: signedIn });
  return (
    <>
      <EmptyState
        title={states("cancelTitle")}
        body={!view.postponed && view.reason ? view.reason : undefined}
      />
      {view.refundedSantim !== null ? (
        <div
          data-refund
          className="flex flex-col gap-s-4 rounded-sheet bg-green-tint p-s-6 tabular-nums"
        >
          <div className="flex items-center justify-between gap-s-4">
            <span className="text-caption text-green-text">{states("refund")}</span>
            <span className="text-h3 font-bold text-green-text">+{etb(view.refundedSantim)}</span>
          </div>
          {wallet.data ? (
            <div className="flex items-center justify-between gap-s-4 border-t border-line pt-s-4 text-body-s">
              <span className="text-green-text">{states("balance")}</span>
              <b className="text-text">{etb(wallet.data.balanceSantim)}</b>
            </div>
          ) : null}
          <p className="text-body-s text-text-2">
            {t("refunded", { amount: etb(view.refundedSantim) })}
          </p>
        </div>
      ) : null}
      <Button href="/drops/" Link={ShellLink}>
        {t("next")}
      </Button>
    </>
  );
}

/** D4 with the V2 look (boards.md §3.4, F29a D4): no winner, the approved body, no refund line (O7). */
function NoWinnerBody() {
  const t = useT("result");
  const states = useT("resultStates");
  return (
    <EmptyState
      title={states("noTitle")}
      body={states("noBody")}
      cta={
        <Button href="/drops/" Link={ShellLink}>
          {t("next")}
        </Button>
      }
    />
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
      : view.running
        ? t("pendingLive")
        : t("pendingScheduled");
  return (
    <div role="status" aria-live="polite">
      <EmptyState title={t("pendingTitle")} body={body} />
    </div>
  );
}
