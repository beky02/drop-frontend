"use client";

// C4 You're in (`/drop/joined?code=`; the board V2Joined; F27c): where a pay join lands. It says only what
// the server has said: "You're in!" and the entry paid wait for `GET /drops/{id}/me` answered after this page opened,
// and the balance for `GET /wallet` answered after it opened (plan D2). The join's refetches go out fire and forget,
// so the cache may still hold the reads from before the 201. The sub promises an SMS only when the player's drop
// alerts are on (`Preferences.smsReminders`, the owner, 27 Nov 2026; O21: no reminder chips). The countdown runs on
// the server's clock (core-ts and the pong offset, rule 4). A player the server doesn't list as joined goes back to
// Detail; a drop that started goes to the room (plan D3).
import {
  DROP_ME_STALE_MS,
  DROP_STALE_MS,
  WALLET_STALE_MS,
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
import {
  Button,
  CloseIcon,
  CountdownBoxes,
  EmptyState,
  Photo,
  Skeleton,
  safePhoto,
  type KitLinkProps,
} from "@drop/ui/kit";
import { useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { GenericError } from "../../components/generic-error";
import { useConfig } from "../../config/use-config";
import { api as appApi, session as appSession } from "../../lib/api";
import { dropHref } from "../../lib/links";
import type { Session } from "../../lib/session";
import { useDropId } from "../../lib/use-drop-id";
import { readOnMountPastLifetime, useStaleUntilReadHere } from "../../lib/use-read-here";
import { useSettledSession } from "../../lib/use-settled-session";
import { shareLinkFor } from "../share/share-link";
import { ShareSheet } from "../share/share-sheet";
import { remindsBeforeStart } from "./sms-reminder";
import { isFreeEntry } from "./entry-label";
import { doubleTapLeft } from "./pay-tap";
import { DropLookupError } from "../../components/drop-lookup-error";
import type { Acting } from "../../lib/acting-as";
import { joinMutationKey, type JoinAnswer, type JoinVariables } from "./use-join";
import { ENDED_STATUSES } from "../drops/ended-drop";

export interface JoinedDeps {
  api?: ApiClient;
  session?: Session;
}

const RUNNING = new Set<Schemas["DropStatus"]>(["LIVE", "PAUSED"]);
const SOON = new Set<Schemas["DropStatus"]>(["SCHEDULED", "DRAFT"]);

/**
 * You're in hands over to the waiting room in its place: once the user moves on it leaves history, so Back from the
 * waiting room (phone Back and its own control agree) lands on Detail without the sheet (F58 scope 6, the owner: "Yes,
 * the drop page"). The waiting room's fallback (`/me/drops/`) stays for a visit with nothing behind it.
 */
function HandOverLink(props: KitLinkProps) {
  return <Link replace {...props} />;
}

/**
 * Whether You're in's way on waits out a double tap's window after Pay (F66a, QA2): its second touch lands where Pay
 * was, so for what is left of that window (at most `DOUBLE_TAP_MS`) the button shows disabled, never a silent dead tap.
 */
function useDoubleTapHeld(): boolean {
  const [held, setHeld] = useState(() => doubleTapLeft() > 0);
  useEffect(() => {
    if (!held) return;
    const id = window.setTimeout(() => setHeld(false), doubleTapLeft());
    return () => window.clearTimeout(id);
  }, [held]);
  return held;
}

/** The route: the drop from the URL (`?code=`; an old `?id=` link is sent on to it, F41), read inside `<Suspense>` (static export). */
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
      return (
        <JoinedScreen key={drop.id} id={drop.id} code={drop.code} api={api} session={session} />
      );
    case "resolving":
      return <JoinedLoading />;
    case "error":
      return (
        <Page>
          <DropLookupError drop={drop} />
        </Page>
      );
    case "none":
    case "unavailable":
      return <NotFound />;
  }
}

/**
 * A read's answer once one landed after this page opened (plan D2): the cache's `dataUpdateCount` grew since the
 * first render (the waiting room's rule). What the cache held before doesn't count. A fetch in flight at mount counts
 * once it lands: the join's invalidation cancels and restarts every fetch in flight after the 201, so it is the join's
 * own read. Latched: a later refetch that fails (focus, the socket's re-read) keeps the answer on screen (TanStack keeps
 * the data), review Q1/L3. The observer's fields are read on every render, so each landing re-renders (TanStack tracks
 * the fields a render reads).
 */
function useAnsweredHere<T>(
  result: { data: T | undefined; isFetching: boolean; isFetchedAfterMount: boolean },
  queryKey: QueryKey,
): T | null {
  const cache = useQueryClient().getQueryCache();
  const find = () => cache.find({ queryKey, exact: true });
  const [atMount] = useState(() => {
    const query = find();
    return { query, count: query?.state.dataUpdateCount ?? 0 };
  });
  const { data, isFetching, isFetchedAfterMount } = result;
  void isFetching;
  void isFetchedAfterMount;
  const query = find();
  // A query the cache built after this page opened (a hand-over removes the user's queries) holds only later reads.
  const since = query === atMount.query ? atMount.count : 0;
  return (query?.state.dataUpdateCount ?? 0) > since ? (data ?? null) : null;
}

/**
 * This page load's join of the drop (F57c D2): the newest 200/201 in the mutation cache, latched at the first render (a
 * later join elsewhere, or the mutation's removal after its 5 min, doesn't change what the page quotes), and only while
 * the identity that tapped is still the one on screen. Null opened any other way (a reload, a link): the page reads as
 * before (D2).
 */
function useJoinAnswer(id: string): JoinAnswer | null {
  const queryClient = useQueryClient();
  const [latched] = useState<{ answer: JoinAnswer; as: Acting } | null>(() => {
    const done = queryClient
      .getMutationCache()
      .findAll({ mutationKey: joinMutationKey(id), status: "success" })
      .sort((a, b) => b.state.submittedAt - a.state.submittedAt);
    for (const mutation of done) {
      const answer = mutation.state.data as JoinAnswer | undefined;
      const as = (mutation.state.variables as JoinVariables | undefined)?.as;
      if (answer && as?.current()) return { answer, as };
    }
    return null;
  });
  return latched && latched.as.current() ? latched.answer : null;
}

function JoinedScreen({
  id,
  code,
  api,
  session,
}: {
  id: string;
  code: string | null;
  api: ApiClient;
  session: Session;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { settled, signedIn } = useSettledSession(session);
  // The join this page load made, whose answer stands in for the reads below (F57c D2).
  const answer = useJoinAnswer(id);
  // Read on mount only without one or past its lifetime (F57c D3): the socket holds its live fields here, and the
  // effect below reads it again when the socket disagrees. A join marks it stale for Detail, not for this page.
  const drop = useQuery({
    ...dropQuery(api, id),
    enabled: settled,
    refetchOnMount: readOnMountPastLifetime(DROP_STALE_MS),
  });
  // Without this page load's join, read again on every open (plan D2): the cache's copy may be from before the join.
  // Their lifetimes count only from an answer read here (F57), so a session that settles after the page opened still
  // reads them.
  const mineStale = useStaleUntilReadHere(DROP_ME_STALE_MS);
  const walletStale = useStaleUntilReadHere(WALLET_STALE_MS);
  const mine = useQuery({
    ...dropMeQuery(api, id),
    enabled: signedIn && answer === null,
    staleTime: mineStale,
  });
  // The balance is read too after an answer that may be the server's stored one (a resend's, a kept key's): its
  // balance is from then (review M1).
  const balanceFromAnswer = answer !== null && !answer.mayBeReplay;
  const wallet = useQuery({
    ...walletQuery(api),
    enabled: signedIn && !balanceFromAnswer,
    staleTime: walletStale,
  });
  const me = useQuery({ ...meQuery(api), enabled: signedIn });
  // The drop's lifecycle for the server's now (the pong) and its start, pause, end or move.
  const live = useLiveDrop(signedIn ? id : null, { lifecycleOnly: true });

  const joinedHere = useAnsweredHere(mine, queryKeys.dropMe(id));
  // The balance waits for its own read; a failed one offers Try again, never the cached balance (review M1, Q2).
  const balanceHere = useAnsweredHere(wallet, queryKeys.wallet);
  // After this page load's join: in, with its entry (for ALREADY_JOINED, the existing registration's; the same in a
  // stored answer), and the balance after it, or a newer one (the join's own write into the wallet, a later read or
  // write: F57c D2); after a possible replay, the balance read here (review M1).
  const joined = answer
    ? { isRegistered: true, entryPaidSantim: answer.entryFeeSantim }
    : joinedHere;
  const balanceSantim =
    answer !== null && balanceFromAnswer
      ? wallet.data && wallet.dataUpdatedAt >= answer.answeredAt
        ? wallet.data.balanceSantim
        : answer.balanceAfterSantim
      : (balanceHere?.balanceSantim ?? null);
  const balanceFailed =
    !balanceFromAnswer && balanceHere === null && wallet.isError && !wallet.isFetching;
  // The socket's word first (the server's own, as the waiting room reads it): a start the drop's re-read hasn't caught
  // up with still goes to the room (review L2).
  const status = live.status ?? drop.data?.status ?? null;
  // Every way on by the drop's code: its read's, else the page's own, the same link either way, so the page is
  // replaced once (review Q4); a failed read still goes to Detail, never Home (F41 Q1). No code (V1's `?id=` only): none.
  const links = { code: drop.data?.code ?? code };
  const detail = dropHref("/drop", links);
  const target = !settled
    ? null
    : !signedIn || (joined !== null && !joined.isRegistered)
      ? detail
      : joined === null || status === null
        ? null
        : RUNNING.has(status)
          ? dropHref("/drop/live", links)
          : SOON.has(status)
            ? null
            : detail; // ended or cancelled: Detail's bar has the result
  // Once per target: a re-render (or a new router object) never replaces the page again.
  const replaced = useRef<string | null>(null);
  useEffect(() => {
    if (target === null || replaced.current === target) return;
    replaced.current = target;
    router.replace(target);
  }, [target, router]);

  // The socket says the drop started, paused or moved and the drop's read still says otherwise: read it again, and the
  // server's drop decides (Detail's rule, review L2). An end reads nothing (F75b, the review's R5): its facts reach the
  // drop's read through the live store's writer.
  const ended = live.end !== null || (live.status !== null && ENDED_STATUSES.has(live.status));
  const liveStatus = ended ? null : live.status;
  const movedTo = live.moved?.startAt ?? null;
  useEffect(() => {
    if (!drop.data) return;
    const disagrees =
      (liveStatus !== null && liveStatus !== drop.data.status) ||
      (movedTo !== null && movedTo !== drop.data.startAt);
    if (disagrees) void queryClient.invalidateQueries({ queryKey: queryKeys.dropAll(id) });
  }, [liveStatus, movedTo, drop.data, id, queryClient]);

  // A read state only while there is nothing to show: a failed refetch never hides what was shown (review Q1).
  const failed =
    !drop.data && drop.isError ? drop.error : !joined && mine.isError ? mine.error : null;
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
      balanceSantim={balanceSantim}
      balanceFailed={balanceFailed}
      onRetryBalance={() => void wallet.refetch()}
      smsReminders={me.data ? me.data.preferences.smsReminders : me.isError ? false : null}
      sharer={me.data?.handle ?? null}
      live={live}
      api={api}
    />
  );
}

function Joined({
  drop,
  entryPaidSantim,
  balanceSantim,
  balanceFailed,
  onRetryBalance,
  smsReminders,
  sharer,
  live,
  api,
}: {
  drop: Schemas["DropDetail"];
  /** The server's `entryPaidSantim` (`GET /drops/{id}/me`). */
  entryPaidSantim: number;
  /** The wallet read after this page opened, else null (a placeholder, or Try again once the read failed). */
  balanceSantim: number | null;
  balanceFailed: boolean;
  onRetryBalance: () => void;
  /** `Preferences.smsReminders`; null until `/me` answers (no sub yet). */
  smsReminders: boolean | null;
  /** `Me.handle` for G6's preview (in-app only). */
  sharer: string | null;
  live: LiveDrop;
  api: ApiClient;
}) {
  const t = useT("join");
  const common = useT("common");
  const etb = useFormatEtb();
  const router = useRouter();
  const params = useSearchParams();
  const offset = live.serverOffsetMs ?? 0;
  const config = useConfig(api);
  // "Invite a friend" opens G6 at `?sheet=share` (F31b): only with a link (a code and a bare `shareHost`).
  // Only the server's host (review C1, Q1).
  const shareLink = shareLinkFor(drop, config.fromServer ? config.links.shareHost : "");
  const setSharing = (open: boolean) => {
    const query = new URLSearchParams(params.toString());
    if (open) query.set("sheet", "share");
    else query.delete("sheet");
    router.replace(`/drop/joined/?${query.toString()}`, { scroll: false });
  };
  const wait = dropHref("/drop/wait", drop) ?? "/";
  const held = useDoubleTapHeld();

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
        <Sub
          smsReminders={smsReminders}
          startAt={drop.startAt}
          offset={offset}
          offsetKnown={live.serverOffsetMs !== null}
        />
        <section className="mt-s-7 flex flex-col gap-s-5 self-stretch rounded-lg bg-white p-s-6 text-left">
          <div className="flex items-center gap-s-5">
            <Thumb url={drop.product.imageSmall ?? drop.product.image} />
            <div className="min-w-0 flex-1">
              <p className="text-v2-body font-bold text-text">{drop.product.name}</p>
              <DateLine startAt={drop.startAt} offset={offset} />
            </div>
          </div>
          <StartsIn startAt={drop.startAt} offset={offset} />
          <div className="flex flex-col gap-s-5 border-t border-line-soft pt-s-4 text-caption tabular-nums">
            <Row label={isFreeEntry(entryPaidSantim) ? t("joined.entryFreeL") : t("joined.paidL")}>
              <span className="inline-flex items-center gap-s-1 font-bold text-green-text">
                <CheckIcon className="size-3.5" aria-hidden="true" />
                {isFreeEntry(entryPaidSantim) ? t("sheet.free") : etb(entryPaidSantim)}
              </span>
            </Row>
            <Row label={t("joined.balNow")}>
              {balanceSantim !== null ? (
                <span className="font-bold text-text">{etb(balanceSantim)}</span>
              ) : balanceFailed ? (
                <Button onClick={onRetryBalance} variant="link">
                  {common("tryAgain")}
                </Button>
              ) : (
                <span data-testid="balance-pending" aria-busy="true" className="w-16">
                  <Skeleton variant="line" />
                </span>
              )}
            </Row>
          </div>
        </section>
      </main>
      <div className="flex flex-col gap-s-2 px-s-7 pt-s-7 pb-[calc(18px+env(safe-area-inset-bottom))]">
        {held ? (
          // A double tap's second touch lands here, where Pay was: disabled for what is left of its window (F66a).
          <Button disabled>{t("joined.toWaiting")}</Button>
        ) : (
          <Button href={wait as `/${string}`} Link={HandOverLink}>
            {t("joined.toWaiting")}
          </Button>
        )}
        <div className="flex gap-s-3">
          <Button href="/drops/" Link={Link} variant="quiet">
            {t("joined.other")}
          </Button>
          {shareLink ? (
            <Button
              onClick={() => setSharing(true)}
              variant="quiet"
              icon={<ShareIcon className="size-4" />}
            >
              {t("joined.invite")}
            </Button>
          ) : null}
        </div>
      </div>
      {shareLink ? (
        <ShareSheet
          open={params.get("sheet") === "share"}
          onClose={() => setSharing(false)}
          drop={drop}
          link={shareLink}
          sharer={sharer}
          serverOffsetMs={live.serverOffsetMs}
        />
      ) : null}
    </div>
  );
}

/** The line under the title: the SMS promise only with drop alerts on; else when it starts (plan D1). */
function Sub({
  smsReminders,
  startAt,
  offset,
  offsetKnown,
}: {
  smsReminders: boolean | null;
  startAt: string;
  offset: number;
  /** The pong's offset has come: until then the reminder promises nothing (review L2). */
  offsetKnown: boolean;
}) {
  const t = useT("join");
  const dateLine = useDateLine();
  const now = useNow(1000);
  const server = serverNow(now, offset);
  const when = dateLine(startAt, server ?? Date.parse(startAt));
  return (
    <p className="mt-s-1 min-h-[1lh] text-body-s text-text-3">
      {smsReminders === null
        ? null
        : // The SMS only for a join more than 15 minutes before the start (0.13.21).
          remindsBeforeStart(smsReminders, startAt, offsetKnown ? server : null)
          ? t("joined.doneSub")
          : t("joined.sub", { when })}
    </p>
  );
}

function DateLine({ startAt, offset }: { startAt: string; offset: number }) {
  const dateLine = useDateLine();
  const now = useNow(1000);
  return (
    <p className="text-caption text-text-3">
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
      <span className="text-text-3">{label}</span>
      {children}
    </div>
  );
}

function Thumb({ url }: { url: string | undefined }) {
  const photo = url ? safePhoto(url) : null;
  return (
    <div className="size-13 shrink-0 overflow-hidden rounded-box bg-stage">
      {photo ? (
        <Photo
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
