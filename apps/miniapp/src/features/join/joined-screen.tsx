"use client";

// C4 You're in (`/drop/joined?code=`, else `?id=`; the board V2Joined; F27c): where a pay join lands. It says only what
// the server has said: "You're in!" and the entry paid wait for `GET /drops/{id}/me` answered after this page opened,
// and the balance for `GET /wallet` answered after it opened (plan D2). The join's refetches go out fire and forget,
// so the cache may still hold the reads from before the 201. The sub promises an SMS only when the player's drop
// alerts are on (`Preferences.smsReminders`, the owner, 27 Nov 2026; O21: no reminder chips). The countdown runs on
// the server's clock (core-ts and the pong offset, rule 4). A player the server doesn't list as joined goes back to
// Detail; a drop that started goes to the room (plan D3).
import {
  dropMeQuery,
  dropQuery,
  meQuery,
  queryKeys,
  toProblem,
  walletQuery,
  type ApiClient,
  type Schemas,
} from "@drop/api";
import { remainingMs, serverNowMs } from "@drop/core-ts";
import { useDateLine, useFormatEtb, useT } from "@drop/i18n";
import { useLiveDrop, type LiveDrop } from "@drop/live";
import { CheckIcon, ShareIcon, States, useNow } from "@drop/ui";
import { Button, CloseIcon, CountdownBoxes, EmptyState, Skeleton, safePhoto } from "@drop/ui/kit";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense, useEffect, type ReactNode } from "react";
import { GenericError } from "../../components/generic-error";
import { api as appApi, session as appSession } from "../../lib/api";
import { dropHref } from "../../lib/links";
import type { Session } from "../../lib/session";
import { useDropId } from "../../lib/use-drop-id";
import { useSettledSession } from "../../lib/use-settled-session";
import { useToasts } from "../../state/toasts";
import { useShareDrop } from "../drop/use-share";

export interface JoinedDeps {
  api?: ApiClient;
  session?: Session;
}

const RUNNING = new Set<Schemas["DropStatus"]>(["LIVE", "PAUSED"]);
const SOON = new Set<Schemas["DropStatus"]>(["SCHEDULED", "DRAFT"]);

/** The route: the drop from the URL (`?code=` or `?id=`), read inside `<Suspense>` (static export). */
export function JoinedRoute(deps: JoinedDeps) {
  return (
    <Suspense fallback={<JoinedLoading />}>
      <JoinedFromUrl {...deps} />
    </Suspense>
  );
}

function JoinedFromUrl({ api = appApi, session = appSession }: JoinedDeps) {
  const drop = useDropId(api);
  switch (drop.kind) {
    case "id":
      return <JoinedScreen key={drop.id} id={drop.id} api={api} session={session} />;
    case "resolving":
      return <JoinedLoading />;
    case "error":
      return (
        <Page>
          <States state="offline" onRetry={drop.retry} retryBusy={false} />
        </Page>
      );
    case "none":
    case "unavailable":
      return <NotFound />;
  }
}

/**
 * A read's answer only once it landed after this page opened, and nothing failed since (plan D2): TanStack's
 * `isFetchedAfterMount` counts from the observer's mount, so what the cache held before doesn't count, and a failed
 * refetch (which keeps the old data) is `isError`. A fetch in flight at mount counts once it lands: the join's
 * invalidation cancels and restarts every fetch in flight after the 201, so it is the join's own read. All three fields
 * are read on every render, so each change re-renders (TanStack tracks the fields a render reads).
 */
function answeredHere<T>({
  isFetchedAfterMount,
  isError,
  data,
}: {
  isFetchedAfterMount: boolean;
  isError: boolean;
  data: T | undefined;
}): T | null {
  return isFetchedAfterMount && !isError ? (data ?? null) : null;
}

function JoinedScreen({ id, api, session }: { id: string; api: ApiClient; session: Session }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { settled, signedIn } = useSettledSession(session);
  const drop = useQuery({ ...dropQuery(api, id, signedIn), enabled: settled });
  // Read again on every open (plan D2): the cache's copy may be from before the join.
  const mine = useQuery({ ...dropMeQuery(api, id), enabled: signedIn, refetchOnMount: "always" });
  const wallet = useQuery({ ...walletQuery(api), enabled: signedIn, refetchOnMount: "always" });
  const me = useQuery({ ...meQuery(api), enabled: signedIn });
  // The drop's lifecycle for the server's now (the pong) and its start, pause, end or move.
  const live = useLiveDrop(signedIn ? id : null, { lifecycleOnly: true });

  const joined = answeredHere(mine);
  const status = drop.data?.status ?? null;
  const target = !settled
    ? null
    : !signedIn || (joined !== null && !joined.isRegistered)
      ? (dropHref("/drop", drop.data ?? { id }) ?? "/")
      : joined === null || status === null
        ? null
        : RUNNING.has(status)
          ? // The V1 room reads `?id=` until F28 (as Detail's links).
            (dropHref("/drop/live", { id }) ?? "/")
          : SOON.has(status)
            ? null
            : (dropHref("/drop", drop.data ?? { id }) ?? "/"); // ended or cancelled: Detail's bar has the result
  useEffect(() => {
    if (target !== null) router.replace(target);
  }, [target, router]);

  // The socket says the drop started, paused, ended or moved: read it again, and the server's drop decides (Detail's
  // rule, review L2).
  const liveStatus = live.status;
  const ended = live.end !== null;
  const movedTo = live.moved?.startAt ?? null;
  useEffect(() => {
    if (!drop.data) return;
    const disagrees =
      (liveStatus !== null && liveStatus !== drop.data.status) ||
      ended ||
      (movedTo !== null && movedTo !== drop.data.startAt);
    if (disagrees) void queryClient.invalidateQueries({ queryKey: queryKeys.dropAll(id) });
  }, [liveStatus, ended, movedTo, drop.data, id, queryClient]);

  const failed = drop.isError ? drop.error : mine.isError ? mine.error : null;
  if (failed && target === null) {
    const code = toProblem(failed).code;
    const busy = drop.isFetching || mine.isFetching;
    const retry = () => {
      if (drop.isError) void drop.refetch();
      if (mine.isError) void mine.refetch();
    };
    if (code === "NOT_FOUND" || code === "VALIDATION") return <NotFound />;
    return (
      <Page>
        {code === "NETWORK" ? (
          <States state="offline" onRetry={retry} retryBusy={busy} />
        ) : (
          <GenericError onRetry={retry} busy={busy} />
        )}
      </Page>
    );
  }
  if (target !== null || joined === null || !drop.data || !joined.isRegistered) {
    return <JoinedLoading />;
  }
  return (
    <Joined
      drop={drop.data}
      entryPaidSantim={joined.entryPaidSantim}
      balanceSantim={answeredHere(wallet)?.balanceSantim ?? null}
      smsReminders={me.data ? me.data.preferences.smsReminders : me.isError ? false : null}
      live={live}
      api={api}
    />
  );
}

function Joined({
  drop,
  entryPaidSantim,
  balanceSantim,
  smsReminders,
  live,
  api,
}: {
  drop: Schemas["DropDetail"];
  /** The server's `entryPaidSantim` (`GET /drops/{id}/me`). */
  entryPaidSantim: number;
  /** The wallet read after this page opened, else null (a placeholder). */
  balanceSantim: number | null;
  /** `Preferences.smsReminders`; null until `/me` answers (no sub yet). */
  smsReminders: boolean | null;
  live: LiveDrop;
  api: ApiClient;
}) {
  const t = useT("join");
  const common = useT("common");
  const detail = useT("detail");
  const etb = useFormatEtb();
  const share = useShareDrop(drop.id, { api, enabled: true });
  const push = useToasts((state) => state.push);
  const onShare = () => {
    void share().then((outcome) => {
      if (outcome === "copied") push({ title: detail("copied") });
      else if (outcome === "failed") push({ title: detail("shareFailed"), tone: "error" });
    });
  };
  const offset = live.serverOffsetMs ?? 0;
  const wait = dropHref("/drop/wait", { id: drop.id }) ?? "/"; // the V1 waiting room reads `?id=` until F29

  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <div className="flex h-13 items-center justify-end px-s-2">
        <Link
          href="/"
          aria-label={common("close")}
          className="flex size-12 items-center justify-center rounded-full text-text focus-ring"
        >
          <CloseIcon className="size-5.5" />
        </Link>
      </div>
      <main className="flex flex-1 flex-col items-center px-s-7 text-center">
        <span
          aria-hidden="true"
          className="flex size-18 items-center justify-center rounded-full bg-mint text-indigo"
        >
          <CheckIcon className="size-9" />
        </span>
        <h1 className="mt-s-6 text-h1 text-text">{t("joined.title")}</h1>
        <Sub smsReminders={smsReminders} startAt={drop.startAt} offset={offset} />
        <section className="mt-s-7 flex flex-col gap-s-5 self-stretch rounded-lg bg-white p-s-6 text-left">
          <div className="flex items-center gap-s-5">
            <Thumb url={drop.product.imageSmall ?? drop.product.image} />
            <div className="min-w-0 flex-1">
              <p className="text-v2-body font-bold text-text">{drop.product.name}</p>
              <DateLine startAt={drop.startAt} offset={offset} />
            </div>
          </div>
          <StartsIn startAt={drop.startAt} offset={offset} />
          <div className="flex flex-col gap-s-3 border-t border-line-soft pt-s-4 text-caption tabular-nums">
            <Row label={t("joined.paidL")}>
              <span className="inline-flex items-center gap-s-1 font-bold text-green-text">
                <CheckIcon className="size-3.5" aria-hidden="true" />
                {etb(entryPaidSantim)}
              </span>
            </Row>
            <Row label={t("joined.balNow")}>
              {balanceSantim === null ? (
                <span data-testid="balance-pending" aria-busy="true" className="w-16">
                  <Skeleton variant="line" />
                </span>
              ) : (
                <span className="font-bold text-text">{etb(balanceSantim)}</span>
              )}
            </Row>
          </div>
        </section>
      </main>
      <div className="flex flex-col gap-s-2 px-s-7 pt-s-7 pb-[calc(18px+env(safe-area-inset-bottom))]">
        <Button href={wait as `/${string}`} Link={Link}>
          {t("joined.toWaiting")}
        </Button>
        <div className="flex gap-s-3">
          <Button href="/drops/" Link={Link} variant="quiet">
            {t("joined.other")}
          </Button>
          <Button onClick={onShare} variant="quiet" icon={<ShareIcon className="size-4" />}>
            {t("joined.invite")}
          </Button>
        </div>
      </div>
    </div>
  );
}

/** The line under the title: the SMS promise only with drop alerts on; else when it starts (plan D1). */
function Sub({
  smsReminders,
  startAt,
  offset,
}: {
  smsReminders: boolean | null;
  startAt: string;
  offset: number;
}) {
  const t = useT("join");
  const dateLine = useDateLine();
  const now = useNow(1000);
  const when = dateLine(startAt, serverNow(now, offset) ?? Date.parse(startAt));
  return (
    <p className="mt-s-1 min-h-[1lh] text-body-s text-text-2">
      {smsReminders === null
        ? null
        : smsReminders
          ? t("joined.doneSub")
          : t("joined.sub", { when })}
    </p>
  );
}

function DateLine({ startAt, offset }: { startAt: string; offset: number }) {
  const dateLine = useDateLine();
  const now = useNow(1000);
  return (
    <p className="text-caption text-text-2">
      {dateLine(startAt, serverNow(now, offset) ?? Date.parse(startAt))}
    </p>
  );
}

/** "Starts in" and the boxes: their own component, so the 250 ms tick re-renders only them. */
function StartsIn({ startAt, offset }: { startAt: string; offset: number }) {
  const t = useT("join");
  const clientNowMs = useNow();
  return (
    <div className="flex flex-col items-center gap-s-2">
      <p className="text-caption font-semibold text-text-3">{t("joined.startsIn")}</p>
      <CountdownBoxes
        remainingMs={
          clientNowMs === null
            ? null
            : remainingMs({ deadlineMs: Date.parse(startAt), clientNowMs, serverOffsetMs: offset })
        }
      />
    </div>
  );
}

const serverNow = (clientNowMs: number | null, offset: number) =>
  clientNowMs === null ? null : serverNowMs({ clientNowMs, serverOffsetMs: offset });

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-s-4">
      <span className="text-text-2">{label}</span>
      {children}
    </div>
  );
}

function Thumb({ url }: { url: string | undefined }) {
  const photo = url ? safePhoto(url) : null;
  return (
    <div className="size-13 shrink-0 overflow-hidden rounded-box bg-stage">
      {photo ? (
        <img
          src={photo}
          alt=""
          decoding="async"
          referrerPolicy="no-referrer"
          className="size-full object-contain"
        />
      ) : null}
    </div>
  );
}

/** The page around a state with no drop to show: the sr-only title (never "You're in!" before the server, plan D4)
 * and, but while it loads, the way back. */
function Page({ children, back = true }: { children: ReactNode; back?: boolean }) {
  const detail = useT("detail");
  const common = useT("common");
  return (
    <div className="flex min-h-dvh flex-col bg-white">
      <div className="flex h-13 items-center justify-end px-s-2">
        {back ? (
          <Link
            href="/"
            aria-label={common("close")}
            className="flex size-12 items-center justify-center rounded-full text-text focus-ring"
          >
            <CloseIcon className="size-5.5" />
          </Link>
        ) : null}
      </div>
      <main className="flex flex-col px-s-6">
        <h1 className="sr-only">{detail("title")}</h1>
        {children}
      </main>
    </div>
  );
}

function JoinedLoading() {
  return (
    <Page back={false}>
      <div aria-busy="true">
        <Skeleton variant="card" />
        <Skeleton variant="line" count={3} className="mt-s-6" />
      </div>
    </Page>
  );
}

function NotFound() {
  const detail = useT("detail");
  const states = useT("states");
  return (
    <Page>
      <EmptyState
        title={detail("notFound")}
        cta={
          <Button href="/drops/" Link={Link} variant="secondary">
            {states("nextDrops")}
          </Button>
        }
      />
    </Page>
  );
}
