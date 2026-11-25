"use client";

import {
  dropQuery,
  dropsQuery,
  resultQuery,
  toProblem,
  type ApiClient,
  type Schemas,
} from "@drop/api";
import { useFormatDate, useFormatEtb, useFormatNumber, useT } from "@drop/i18n";
import {
  ChevronLeftIcon,
  Confetti,
  DropCard,
  ProductPhoto,
  ProductRow,
  States,
  buttonClass,
  noBreak,
  type CardLinkProps,
} from "@drop/ui";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useId, type ReactNode } from "react";
import { DropBadge } from "../../components/drop-badge";
import { GenericError } from "../../components/generic-error";
import { api as appApi, session as appSession } from "../../lib/api";
import { isDropId } from "../../lib/drop-id";
import type { Session } from "../../lib/session";
import { useSettledSession } from "../../lib/use-settled-session";
import { cardAction } from "../home/card-action";
import { resultView, type ResultView } from "./result-view";

export interface ResultDeps {
  api?: ApiClient;
  session?: Session;
}
type Deps = Required<ResultDeps>;

/** Back goes to Home's Results tab, where ended drops are listed. */
const BACK = "/?tab=results";
const UPCOMING = "/?tab=upcoming";
/** How often a result that isn't final is asked again while its drop runs (plan D3). */
const PENDING_REFETCH_MS = 3_000;

/**
 * `/drop/result?id=` (static export: the id is a query param, read with `useSearchParams` inside `<Suspense>`). The
 * exported HTML shows the loading state with the page's heading until the script runs.
 */
export function ResultRoute(deps: ResultDeps) {
  return (
    <Suspense fallback={<ResultLoading />}>
      <ResultFromUrl {...deps} />
    </Suspense>
  );
}

function ResultFromUrl(deps: ResultDeps) {
  const id = useSearchParams().get("id");
  // Another drop is another result: nothing of this one's state carries over.
  return <ResultScreen key={id ?? ""} dropId={id} {...deps} />;
}

/** D1–D4 (design-spec §4, plan D1–D7): what the server says happened. Nothing on it charges or decides. */
function ResultScreen({
  dropId,
  api = appApi,
  session = appSession,
}: { dropId: string | null } & ResultDeps) {
  // The contract's `DropId` is a UUID: anything else is neither fetched nor shown.
  if (!isDropId(dropId)) {
    return (
      <Shell>
        <NotFound />
      </Shell>
    );
  }
  return <ResultGate dropId={dropId} api={api} session={session} />;
}

/** The two reads, then the outcome or the state that stands in for it (plan D6). */
function ResultGate({ dropId, api, session }: { dropId: string } & Deps) {
  const { settled, signedIn } = useSettledSession(session);
  // The product's name and photo, and whether a drop with no result yet is running: the result has neither.
  const drop = useQuery({ ...dropQuery(api, dropId, signedIn), enabled: settled });
  const result = useQuery({
    ...resultQuery(api, dropId, signedIn),
    enabled: settled,
    // Not decided while the drop runs: ask again until the server says how it ended (plan D3, AC 5).
    // The same rule as the copy and the link (`resultView`'s `running`), so the two can't drift (review Q1).
    refetchInterval: (query) => {
      const data = query.state.data;
      const status = drop.data?.status;
      const shown = data !== undefined && status ? resultView(data, status) : null;
      return shown?.kind === "pending" && shown.running ? PENDING_REFETCH_MS : false;
    },
  });

  // One Shell in every state, so its live region stays the same node from the skeleton to the outcome.
  const view =
    result.data !== undefined && drop.data ? resultView(result.data, drop.data.status) : null;
  const failed = result.isError ? result.error : drop.isError ? drop.error : null;
  let body: ReactNode;
  if (view !== null && result.data !== undefined && drop.data) {
    body = (
      <OutcomeBody
        view={view}
        result={result.data}
        drop={drop.data}
        dropId={dropId}
        api={api}
        signedIn={signedIn}
      />
    );
  } else if (failed !== null) {
    const code = toProblem(failed).code;
    const busy = result.isFetching || drop.isFetching;
    const retry = () => {
      if (result.isError) void result.refetch();
      if (drop.isError) void drop.refetch();
    };
    body =
      code === "NETWORK" ? (
        <States state="offline" onRetry={retry} retryBusy={busy} />
      ) : code === "NOT_FOUND" || code === "VALIDATION" ? (
        <NotFound />
      ) : (
        <GenericError onRetry={retry} busy={busy} />
      );
  } else {
    body = <States state="loading" count={1} />;
  }
  return (
    <Shell
      headline={
        view !== null && drop.data ? (
          <OutcomeHeadline view={view} product={drop.data.product.name} />
        ) : null
      }
    >
      {body}
    </Shell>
  );
}

/**
 * The page around every state: Back, the visible `h1` (the exported HTML's too), and the outcome's headline in a
 * polite live region that is there from the first render, so the outcome is read when it replaces the skeleton
 * (TDD §9: announce the result; polite, not assertive: it is this page's own content after a navigation, report
 * Deviations).
 */
function Shell({ headline, children }: { headline?: ReactNode; children: ReactNode }) {
  const t = useT();
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col bg-paper px-4 pb-6">
      <header className="grid min-h-14 grid-cols-[3rem_minmax(0,1fr)_3rem] items-center gap-2">
        <Link
          href={BACK}
          prefetch={false}
          aria-label={t("common.back")}
          className="-ml-3 flex size-12 items-center justify-center rounded-full text-indigo focus-visible:outline-2 focus-visible:outline-indigo"
        >
          <ChevronLeftIcon className="size-6" />
        </Link>
        <h1 className="text-center text-title text-indigo">{t("result.title")}</h1>
        <span aria-hidden="true" />
      </header>
      <div aria-live="polite" data-outcome>
        {headline}
      </div>
      <div className="flex flex-col gap-4">{children}</div>
    </main>
  );
}

function ResultLoading() {
  return (
    <Shell>
      <States state="loading" count={1} />
    </Shell>
  );
}

/** No such drop (a 404, a 422, an id that isn't one). */
function NotFound() {
  const t = useT();
  return (
    <section className="flex flex-col items-center gap-6 py-8 text-center">
      <h2 className="text-title text-indigo">{t("detail.notFound")}</h2>
      <Link
        href={UPCOMING}
        prefetch={false}
        className={buttonClass({ variant: "text", size: "md" })}
      >
        {t("states.nextDrops")}
      </Link>
    </section>
  );
}

function Headline({ children }: { children: ReactNode }) {
  return <h2 className="pt-2 pb-4 text-display break-words text-indigo">{children}</h2>;
}

/** The outcome's headline (plan D5), in the Shell's live region. */
function OutcomeHeadline({ view, product }: { view: ResultView; product: string }) {
  const t = useT("result");
  switch (view.kind) {
    case "won":
      return <Headline>{t("wonTitle", { product })}</Headline>;
    case "lost":
      return <Headline>{t("lostTitle", { handle: view.winnerHandle, product })}</Headline>;
    case "cancelled":
      return <Headline>{t("cancelledTitle")}</Headline>;
    case "postponed":
      return <Headline>{t("postponedTitle")}</Headline>;
    case "noWinner":
      return <Headline>{t("noWinnerTitle")}</Headline>;
    case "pending":
      return <Headline>{t("pendingTitle")}</Headline>;
  }
}

/** One outcome under its headline (plan D5): D1 won, D2 lost, D3 cancelled or postponed, D4 no winner, not final. */
function OutcomeBody({
  view,
  result,
  drop,
  dropId,
  api,
  signedIn,
}: {
  view: ResultView;
  /** Null while the drop isn't over (`view` is then pending). */
  result: Schemas["DropResult"] | null;
  drop: Schemas["DropDetail"];
  dropId: string;
  api: ApiClient;
  signedIn: boolean;
}) {
  const t = useT("result");
  const sub = useSubLine(view, result, drop);
  const row = <ProductRow imageUrl={drop.product.image} name={drop.product.name} sub={sub} />;
  const id = encodeURIComponent(dropId);

  switch (view.kind) {
    case "won":
      return (
        <>
          {/* D1's confetti falls over the photo only, never over the headline (review D2). */}
          <div data-celebrate className="relative">
            <ProductPhoto imageUrl={drop.product.image} />
            {view.next === "claim" ? <Confetti /> : null}
          </div>
          {view.next === "claim" ? <p className="text-body text-v1-body">{t("wonBody")}</p> : null}
          <Link
            href={`/claim/?id=${id}`}
            prefetch={false}
            className={buttonClass({ variant: "primary", className: "w-full" })}
          >
            {view.next === "claim" ? t("claim") : <ClaimStatusLabel />}
          </Link>
          <BidLogLink result={result} />
        </>
      );
    case "lost":
      return (
        <>
          {row}
          {/* Only for someone who took part: a watcher has nothing to be thanked for (review D1). */}
          {result?.mine ? <p className="text-body text-v1-body">{t("lostBody")}</p> : null}
          <Rows mine={result?.mine ?? null} totalBids={result?.totalBids ?? 0} />
          <BidLogLink result={result} />
          <NextDrop api={api} signedIn={signedIn} />
        </>
      );
    case "cancelled":
      return (
        <>
          {row}
          {view.reason ? (
            <dl data-result-rows className="rounded-card bg-white p-4">
              <dt className="text-small text-v1-secondary">{t("reason")}</dt>
              <dd className="mt-1 text-body break-words whitespace-pre-line text-indigo">
                {view.reason}
              </dd>
            </dl>
          ) : null}
          <Refund santim={view.refundedSantim} />
          <BidLogLink result={result} />
          <UpcomingLink />
        </>
      );
    case "postponed":
      return (
        <>
          {row}
          <p className="text-body text-v1-body">{t("postponedBody")}</p>
          <Refund santim={view.refundedSantim} />
          <UpcomingLink />
        </>
      );
    case "noWinner":
      return (
        <>
          {row}
          <p className="text-body text-v1-body">{t("noWinnerBody")}</p>
          <Rows mine={result?.mine ?? null} totalBids={null} />
          <BidLogLink result={result} />
          <UpcomingLink />
        </>
      );
    case "pending":
      return (
        <>
          {row}
          <p className="text-body text-v1-body">
            {view.running ? t("pendingLive") : t("pendingScheduled")}
          </p>
          <Link
            href={view.running ? `/drop/live/?id=${id}` : `/drop/?id=${id}`}
            prefetch={false}
            className={buttonClass({ variant: "secondary", className: "w-full" })}
          >
            <PendingLinkLabel running={view.running} />
          </Link>
        </>
      );
  }
}

/** The product row's line: when it ended, or what became of it. */
function useSubLine(
  view: ResultView,
  result: Schemas["DropResult"] | null,
  drop: Schemas["DropDetail"],
) {
  const t = useT("home");
  const formatDate = useFormatDate();
  switch (view.kind) {
    case "cancelled":
      return t("cancelled");
    case "postponed":
      return t("postponed");
    case "pending":
      return view.running
        ? t("live")
        : t("startsAt", { time: formatDate(drop.startAt, "startsAt") });
    default:
      return t("endedOn", {
        date: formatDate(result?.closedAt ?? drop.deadlineAt ?? drop.startAt, "day"),
      });
  }
}

function ClaimStatusLabel() {
  return useT("claim")("status");
}

function PendingLinkLabel({ running }: { running: boolean }) {
  const t = useT();
  return running ? t("states.watch") : t("home.details");
}

/**
 * The summary card (D2, D4): the user's bids and spend when the server sent `mine` (the caller was in the drop), and
 * the drop's total bids where it counts. Every number as the API sends it.
 */
function Rows({
  mine,
  totalBids,
}: {
  mine: Schemas["DropResult"]["mine"];
  totalBids: number | null;
}) {
  const t = useT("result");
  const etb = useFormatEtb();
  const number = useFormatNumber();
  const rows: { label: string; value: ReactNode }[] = [];
  if (mine && mine.bidsUsed !== undefined) {
    rows.push({ label: t("yourBids"), value: number(mine.bidsUsed) });
  }
  if (mine && mine.spentSantim !== undefined) {
    rows.push({ label: t("spent"), value: noBreak(etb(mine.spentSantim)) });
  }
  if (totalBids !== null) rows.push({ label: t("totalBids"), value: number(totalBids) });
  if (rows.length === 0) return null;
  return (
    <dl data-result-rows className="rounded-card bg-white px-4 py-1">
      {rows.map((row) => (
        <div
          key={row.label}
          className="flex items-baseline justify-between gap-4 border-b border-line py-3 last:border-b-0"
        >
          <dt className="text-body text-v1-secondary">{row.label}</dt>
          <dd className="text-body font-bold text-indigo tabular-nums">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * What came back to the balance, only when the API says something did (plan A1). PRD S5's sentence, with no breakdown:
 * the result doesn't say what the amount is made of (a free entry, a drop cancelled before it started),
 * so naming "entry fee and bids" could be false (review M1).
 */
function Refund({ santim }: { santim: number | null }) {
  const t = useT("result");
  const etb = useFormatEtb();
  if (santim === null || santim <= 0) return null;
  return (
    <p data-refund className="rounded-card bg-leading-bg px-4 py-3 text-body text-leading">
      {t("refunded", { amount: noBreak(etb(santim)) })}
    </p>
  );
}

/**
 * "See the bid log" (design-spec D2, PRD S5 and §7.1.4; F10b D9): every drop with a chain has a public log, shown on
 * the fairness page with its final hash. A drop that never started has none.
 */
function BidLogLink({ result }: { result: Schemas["DropResult"] | null }) {
  const t = useT("result");
  if (!result?.finalHash || !isDropId(result.dropId)) return null;
  return (
    <Link
      href={`/settings/fairness/?id=${encodeURIComponent(result.dropId)}`}
      prefetch={false}
      className={buttonClass({ variant: "text", className: "w-full" })}
    >
      {t("bidLog")}
    </Link>
  );
}

function UpcomingLink() {
  const t = useT();
  return (
    <Link
      href={UPCOMING}
      prefetch={false}
      className={buttonClass({ variant: "secondary", className: "w-full" })}
    >
      {t("states.nextDrops")}
    </Link>
  );
}

function AppLink({ href, ...props }: CardLinkProps) {
  return <Link href={href} prefetch={false} {...props} />;
}

/**
 * D2's next drop (PRD S5): the first upcoming one (the contract lists the soonest start first), as Home's card with
 * its one action. While it loads or if it fails, nothing but the link to the upcoming drops; none → that link.
 */
function NextDrop({ api, signedIn }: { api: ApiClient; signedIn: boolean }) {
  const t = useT("result");
  const titleId = useId();
  const upcoming = useQuery(dropsQuery(api, "upcoming", signedIn));
  const next = upcoming.data?.items[0];
  const action = next ? cardAction(next) : null;
  if (!next || !action) return upcoming.isPending ? null : <UpcomingLink />;
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3">
      <h2 id={titleId} className="pt-2 text-title text-indigo">
        {t("nextTitle")}
      </h2>
      <DropCard
        name={next.product.name}
        imageUrl={next.product.image}
        badge={<DropBadge drop={next} />}
        joinedCount={next.registeredCount}
        entryFeeSantim={next.entryFeeSantim}
        action={action.action}
        href={action.href}
        Link={AppLink}
        headingLevel={3}
      />
    </section>
  );
}
