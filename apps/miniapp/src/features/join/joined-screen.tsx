"use client";

// C4 You're in (`/drop/joined?code=`; the board V2Joined; F27c): where a pay join lands. It says only what
// the server has said: "You're in!" and the entry paid wait for `GET /drops/{id}/me` answered after this page opened,
// and the balance for `GET /wallet` answered after it opened (plan D2). The join's refetches go out fire and forget,
// so the cache may still hold the reads from before the 201. The sub promises an SMS only when the player's drop
// alerts are on (`Preferences.smsReminders`, the owner, 27 Nov 2026; O21: no reminder chips). The countdown runs on
// the server's clock (core-ts and the pong offset, rule 4). A player the server doesn't list as joined goes back to
// Detail; a drop that started goes to the room (plan D3). The money rules live in joined-facts.ts, shared with the
// desktop pop-up's done step: from 1024 px this page hands over to the drop page with it (F107b, Answered 4).
import {
  DROP_STALE_MS,
  dropQuery,
  meQuery,
  queryKeys,
  toProblem,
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
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, type ReactNode } from "react";
import { GenericError } from "../../components/generic-error";
import { useConfig } from "../../config/use-config";
import { api as appApi, session as appSession } from "../../lib/api";
import { dropHref } from "../../lib/links";
import type { Session } from "../../lib/session";
import { useDropId } from "../../lib/use-drop-id";
import { readOnMountPastLifetime } from "../../lib/use-read-here";
import { useSettledSession } from "../../lib/use-settled-session";
import { shareLinkFor } from "../share/share-link";
import { ShareSheet } from "../share/share-sheet";
import { remindsBeforeStart } from "./sms-reminder";
import { isFreeEntry } from "./entry-label";
import { useDoubleTapHeld } from "./pay-tap";
import { DropLookupError } from "../../components/drop-lookup-error";
import { isEndedStatus } from "../drops/ended-statuses";
import { DetailSkeleton } from "../drop/desktop/detail-skeleton";
import { useDesktopLayout, useDesktopLoading } from "../../shell/use-desktop";
import { useJoinedFacts } from "./joined-facts";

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
  // From 1024 px You're in is the drop page's pop-up (F107b, Answered 4): this page hands over to it and never draws its
  // phone markup there. Before the width is known (the exported HTML, the hydration render): the loading view.
  const desktop = useDesktopLayout();
  const widthUnknown = useDesktopLoading() && !desktop;
  switch (drop.kind) {
    case "id": {
      // No code to link with (F41: no `?id=` links): this page stays, in the phone column centred at 480 px.
      const handOver = desktop ? dropHref("/drop", { code: drop.code }, { sheet: "joined" }) : null;
      if (handOver !== null) return <ToDropPage target={handOver} />;
      if (widthUnknown) return <JoinedLoading />;
      return (
        <JoinedScreen key={drop.id} id={drop.id} code={drop.code} api={api} session={session} />
      );
    }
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
 * At desktop width (F107b, Answered 4): the drop page in its joined state with the "You're in!" pop-up over it
 * (`?sheet=joined`), in this page's place. The drop page's pop-up reads what this page would (the join's answer, else
 * `GET /drops/{id}/me` and `GET /wallet` answered there), never a guessed number.
 */
function ToDropPage({ target }: { target: string }) {
  const router = useRouter();
  useEffect(() => {
    router.replace(target);
  }, [router, target]);
  return <JoinedLoading />;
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
  // The join's answer, else the reads made here: in, the entry and the balance (joined-facts.ts).
  const { joined, balanceSantim, balanceFailed, retryBalance, mine } = useJoinedFacts(id, {
    api,
    signedIn,
  });
  // Read on mount only without one or past its lifetime (F57c D3): the socket holds its live fields here, and the
  // effect below reads it again when the socket disagrees. A join marks it stale for Detail, not for this page.
  const drop = useQuery({
    ...dropQuery(api, id),
    enabled: settled,
    refetchOnMount: readOnMountPastLifetime(DROP_STALE_MS),
  });
  const me = useQuery({ ...meQuery(api), enabled: signedIn });
  // The drop's lifecycle for the server's now (the pong) and its start, pause, end or move.
  const live = useLiveDrop(signedIn ? id : null, { lifecycleOnly: true });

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
  const ended = live.end !== null || (live.status !== null && isEndedStatus(live.status));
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
      onRetryBalance={retryBalance}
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
    // From 1024 px (the desktop chrome around it while a phone-only state shows, F107b): centred at 480 px.
    <div className="flex min-h-dvh flex-col bg-white lg:mx-auto lg:w-full lg:max-w-[480px]">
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

/**
 * While the drop is read (and the exported HTML): the phone's loading, and from 1024 px the drop page's desktop skeleton
 * by CSS (the page it hands over to, F107b; Detail's loading rule, F98 plan D2), never the phone's there.
 */
function JoinedLoading() {
  const desktopLoading = useDesktopLoading();
  return (
    <>
      <div className={desktopLoading ? "lg:hidden" : undefined}>
        <Page back={false}>
          <div aria-busy="true">
            <Skeleton variant="card" />
            <Skeleton variant="line" count={3} className="mt-s-6" />
          </div>
        </Page>
      </div>
      {desktopLoading ? (
        <div className="hidden lg:block">
          <DetailSkeleton />
        </div>
      ) : null}
    </>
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
