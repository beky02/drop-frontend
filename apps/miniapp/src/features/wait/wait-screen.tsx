"use client";

// C5 the waiting room, V2 (F29b; boards.md §1): the prize, the countdown to the start on the server's clock with the
// people in, and Get ready (the entry paid, N of M bids covered, the first bid, the clock rule, the SMS reminder when
// on). Nothing here charges. The gate (F07a/F13/F23a, kept) decides who waits here and where they go: `started` → the
// live room, replaced without a reload; an end or a postpone without a new start → the result (its refund); not
// registered → Detail. A V2 postpone (`moved`, B25) keeps the user here with the new countdown and the moved banner.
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
import { useDateLine, useT } from "@drop/i18n";
import { useLiveDrop, useLiveResync, type LiveDrop } from "@drop/live";
import { LockIcon, States, useNow } from "@drop/ui";
import {
  BackBar,
  Banner,
  Button,
  EmptyState,
  PrizeCard,
  STICKY_ACTION_BAR_SPACE,
  Skeleton,
  StickyActionBar,
  WalletChip,
} from "@drop/ui/kit";
import { useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { Suspense, lazy, useEffect, useRef, useState, type ReactNode } from "react";
import { GenericError } from "../../components/generic-error";
import { useConfig } from "../../config/use-config";
import { api as appApi, session as appSession } from "../../lib/api";
import { dropHref } from "../../lib/links";
import { reloadPage } from "../../lib/reload";
import type { Session } from "../../lib/session";
import { useDropId } from "../../lib/use-drop-id";
import { useSettledSession } from "../../lib/use-settled-session";
import { ShellLink } from "../../shell/shell-link";
import type { TopupFlowDeps } from "../topup/use-topup-flow";
import { RoomBoundary } from "../live/room-boundary";
import { useRoomUser } from "../live/use-room-user";
import type { UserState } from "../live/user-state";
import { GetReady, type CoverState } from "./components/get-ready";
import { StartBoxes, useToStart } from "./components/start-boxes";
import { waitLeaveFor } from "./leave-for";
import { readiness } from "./readiness";

/** Phase 2's top-up from Get ready (`flags.topup`): never in the first load, never rendered in phase 1 (F07b P1). */
const TopupSheet = lazy(() =>
  import("../topup/topup-sheet").then((module) => ({ default: module.TopupSheet })),
);

export interface WaitDeps {
  api?: ApiClient;
  session?: Session;
  /** The top-up sheet's bridge, kept orders and polling (the app's by default). */
  topup?: Omit<TopupFlowDeps, "api" | "session">;
}
type Deps = Required<Omit<WaitDeps, "topup">> & Pick<WaitDeps, "topup">;

/** Back goes to My drops, where the drop is listed (the board). */
const BACK = "/me/drops/";
/** The page part of a link, so the same way out by id and then by code isn't a second one. */
const pageOf = (href: string): string => href.split("?")[0] ?? href;

/**
 * `/drop/wait?code=` or `?id=` (static export: read with `useSearchParams` inside `<Suspense>`). The exported HTML shows
 * the loading state with the page's heading until the script runs.
 */
export function WaitRoute(deps: WaitDeps) {
  return (
    <Suspense fallback={<WaitLoading />}>
      <WaitFromUrl {...deps} />
    </Suspense>
  );
}

/** The sign-in error with Try again, which signs in again (the live socket follows a session). */
function NoSession({ session }: { session: Session }) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  return (
    <GenericError
      body={t("session.errorBody")}
      busy={busy}
      onRetry={() => {
        setBusy(true);
        void session.retry().finally(() => setBusy(false));
      }}
    />
  );
}

function WaitFromUrl({ api = appApi, session = appSession, topup }: WaitDeps) {
  const drop = useDropId(api);
  if (drop.kind === "resolving") return <WaitLoading />;
  if (drop.kind === "error") {
    return (
      <Shell>
        <GenericError onRetry={drop.retry} busy={false} />
      </Shell>
    );
  }
  if (drop.kind !== "id") {
    return (
      <Shell>
        <NotFound />
      </Shell>
    );
  }
  // Another drop is another waiting room: nothing of this one's state carries over.
  return <WaitGate key={drop.id} dropId={drop.id} api={api} session={session} topup={topup} />;
}

/**
 * Whether the query had a successful answer since this component mounted: its `dataUpdateCount` grew. A failed fetch
 * doesn't count (TanStack keeps the old data on an error), nor does what the cache held before.
 */
function useAnsweredHere(queryKey: QueryKey): boolean {
  const client = useQueryClient();
  const [atMount] = useState(() => client.getQueryState(queryKey)?.dataUpdateCount ?? 0);
  return (client.getQueryState(queryKey)?.dataUpdateCount ?? 0) > atMount;
}

/**
 * Decides what shows: the waiting room, a read state, or nothing but the way out (F07a D3, D4). Once it leaves it never
 * shows the waiting room again, whatever arrives before the next page.
 */
function WaitGate({ dropId, api, session, topup }: { dropId: string } & Deps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { settled, signedIn } = useSettledSession(session);
  const drop = useQuery({ ...dropQuery(api, dropId, signedIn), enabled: settled });
  const dropMe = useQuery({ ...dropMeQuery(api, dropId), enabled: signedIn });
  // The wallet goes out with the drop's read, not after it (perf P3); useRoomUser reads it from the cache.
  useQuery({ ...walletQuery(api), enabled: signedIn });
  // REST says SCHEDULED and not registered: that `sub` gets lifecycle messages only (0.13.0), no snapshot to wait for.
  const dropMeHere = useAnsweredHere(queryKeys.dropMe(dropId));
  const lifecycleOnly =
    drop.data?.status === "SCHEDULED" && dropMeHere && dropMe.data?.isRegistered === false;
  const live = useLiveDrop(dropId, { lifecycleOnly });
  const resync = useLiveResync(dropId);
  // Started here, not in the waiting room below: `/wallet` and `/me` go out with the drop's read, not after it (perf P3).
  const room = useRoomUser(dropId, live, { api, session });
  // REST's word only once it answered *for this page*: a cached answer can be from before the join (the live room's,
  // watching), the join's refetch may still be on its way, and a failed refetch keeps the old data (money M1, quality Q1).
  const walletHere = useAnsweredHere(queryKeys.wallet);

  const snapshot = live.snapshot;
  const status = live.status ?? drop.data?.status ?? null;
  const registeredNow = dropMeHere ? dropMe.data?.isRegistered : undefined;
  // D4: not registered only when every source that answered says so (outside telebirr nobody is), and only once the
  // drop's status is known, so a started drop's room comes first (live-clock L2).
  const restSaysNot = signedIn ? registeredNow === false : settled;
  const notRegistered =
    status !== null && restSaysNot && (snapshot === null || !snapshot.isRegistered);
  // Every way out by the drop's code once it is known (F29b D2a), else its id.
  const links = { id: dropId, code: drop.data?.code ?? null };
  const target =
    waitLeaveFor({ status, end: live.end }, links) ??
    (notRegistered ? dropHref("/drop", links) : null);
  // The card's user: the socket's `you`, or REST's once both its reads answered for this page and say joined.
  const user = room.user;
  const cardUser =
    user !== null && user.isRegistered && (user.source === "you" || (dropMeHere && walletHere))
      ? user
      : null;

  // Sticky: from the render that decides to leave, the waiting room is gone for good (F07a AC 2's "no flash"). The same
  // page by id and then by code isn't a second way out.
  const [leaving, setLeaving] = useState<string | null>(null);
  if (target !== null && (leaving === null || pageOf(target) !== pageOf(leaving))) {
    setLeaving(target);
  }
  const replaced = useRef<string | null>(null);
  const ended = live.end !== null || status === "POSTPONED" || status === "CANCELLED";
  useEffect(() => {
    if (leaving === null || replaced.current === pageOf(leaving)) return;
    replaced.current = pageOf(leaving); // once per page, however often this runs (F07a AC 2's "once")
    // The money moved (a cancel's or the funding gate's refund): the drop, its `me` and the wallet are read again, so
    // the result shows them fresh (F29b D2; contract `postponed`/`cancelled`: refetch).
    if (ended) {
      void queryClient.invalidateQueries({ queryKey: dropQuery(api, dropId, signedIn).queryKey });
      void queryClient.invalidateQueries({ queryKey: queryKeys.dropMe(dropId) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.wallet });
    }
    router.replace(leaving);
  }, [leaving, router, ended, queryClient, api, dropId, signedIn]);

  // D5: the socket gives the lobby (0.13.0), or a non-player's snapshot (before B21), while REST says joined (joined
  // meanwhile): ask it again for the room, once per visit.
  const resynced = useRef(false);
  const askAgain =
    (live.mode === "lobby" || snapshot?.isRegistered === false) && registeredNow === true;
  useEffect(() => {
    if (!askAgain || resynced.current) return;
    resynced.current = true;
    resync();
  }, [askAgain, resync]);

  if (leaving !== null) return <Leaving toLive={pageOf(leaving) === "/drop/live/"} />;
  if (live.stopped === "noSession") {
    // No session, so no live ticket (0.13.0, F23 Q2; 0.13.16: tickets only with a session): the sign-in error.
    return (
      <Shell>
        <NoSession session={session} />
      </Shell>
    );
  }
  if (live.stopped === "notFound") {
    return (
      <Shell>
        <NotFound focusTitle />
      </Shell>
    );
  }
  if (live.stopped === "replaced") {
    // 4409: the server closed this connection and the contract says not to reconnect, so no `started` can come.
    return (
      <Shell>
        <GenericError
          busy={false}
          focusTitle
          onRetry={() => {
            if (navigator.onLine) reloadPage();
          }}
        />
      </Shell>
    );
  }
  if (drop.data) {
    return (
      <WaitingRoom
        drop={drop.data}
        live={live}
        dropId={dropId}
        user={cardUser}
        dropMe={dropMeHere ? (dropMe.data ?? null) : null}
        userFailed={room.failed}
        onUserRetry={room.retry}
        userRetrying={room.retrying}
        // A top-up has no live event: the socket is asked again for `you` (contract; F07a D7).
        onPaid={resync}
        api={api}
        session={session}
        topup={topup}
      />
    );
  }
  if (drop.isError) {
    const code = toProblem(drop.error).code;
    const retry = () => void drop.refetch();
    return (
      <Shell>
        {code === "NETWORK" ? (
          <States state="offline" onRetry={retry} retryBusy={drop.isFetching} />
        ) : code === "NOT_FOUND" || code === "VALIDATION" ? (
          <NotFound />
        ) : (
          <GenericError onRetry={retry} busy={drop.isFetching} />
        )}
      </Shell>
    );
  }
  return <WaitLoading />;
}

/** The page around every state: the BackBar (← My drops, the title) and, in the room itself, the WalletChip. */
function Shell({ children, right }: { children: ReactNode; right?: ReactNode }) {
  const t = useT("waitingRoom");
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col bg-paper">
      <BackBar title={t("title")} backTo={BACK} right={right} Link={ShellLink} />
      {children}
    </main>
  );
}

function WaitLoading() {
  return (
    <Shell>
      <div aria-busy="true" className="flex flex-col gap-s-4 px-page-x pt-s-2">
        <Skeleton className="h-23 rounded-v2-card" />
        <Skeleton className="h-34 rounded-v2-card" />
        <Skeleton className="h-60 rounded-v2-card" />
      </div>
    </Shell>
  );
}

/**
 * On the way out: nothing of the waiting room. On the way to the live room it is the live room's own loading state
 * (its sr-only heading, a skeleton), so the next page takes over without a change.
 */
function Leaving({ toLive }: { toLive: boolean }) {
  const t = useT();
  return (
    <main aria-busy="true" className="mx-auto flex min-h-dvh max-w-md flex-col bg-paper">
      <h1 className="sr-only">{toLive ? t("live.roomTitle") : t("waitingRoom.title")}</h1>
      <div className="h-14" />
      <div className="flex flex-col gap-s-4 px-page-x pt-s-2">
        <Skeleton className="h-23 rounded-v2-card" />
        <Skeleton className="h-34 rounded-v2-card" />
      </div>
    </main>
  );
}

/**
 * No such drop (a 404, a 422, a code that names none, the socket's NOT_FOUND). The socket's comes after the room was
 * shown: its title takes focus, so the change is read (F07a A-review).
 */
function NotFound({ focusTitle = false }: { focusTitle?: boolean }) {
  const t = useT();
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!focusTitle) return;
    const title = box.current?.querySelector("h2");
    title?.setAttribute("tabindex", "-1");
    title?.focus({ preventScroll: true });
  }, [focusTitle]);
  return (
    <div ref={box} className="px-page-x">
      <EmptyState
        title={t("detail.notFound")}
        cta={
          <Button href="/drops/" Link={ShellLink}>
            {t("states.nextDrops")}
          </Button>
        }
      />
    </div>
  );
}

/** "Starts in m:ss" on the disabled button, on the same countdown as the boxes (days first from one day). */
function StartsIn({ startAt, serverOffsetMs }: { startAt: string; serverOffsetMs: number | null }) {
  const t = useT("waitingRoom");
  const wait = useT("wait");
  const left = useToStart(startAt, serverOffsetMs);
  const clock =
    left === null
      ? "–:––"
      : left.days > 0
        ? `${wait("days", { days: left.days })} ${left.clock}`
        : left.clock;
  return <>{t("btn", { clock })}</>;
}

/** C5 itself (boards.md §1): the prize, the countdown and the people in, Get ready, the pinned bar. */
function WaitingRoom({
  drop,
  live,
  dropId,
  user,
  dropMe,
  userFailed,
  onUserRetry,
  userRetrying,
  onPaid,
  api,
  session,
  topup,
}: {
  drop: Schemas["DropDetail"];
  live: LiveDrop;
  dropId: string;
  /** The user's state for the card, from the server for this page (WaitGate), or null while it isn't. */
  user: UserState | null;
  /** `GET /drops/{id}/me` as answered for this page (the entry paid, `maxBids`), or null. */
  dropMe: Schemas["MyDropState"] | null;
  userFailed: boolean;
  onUserRetry: () => void;
  userRetrying: boolean;
  onPaid: () => void;
} & Deps) {
  const t = useT("waitingRoom");
  const router = useRouter();
  const dateLine = useDateLine();
  const now = useNow(60_000);
  const { signedIn } = useSettledSession(session);
  const { flags } = useConfig(api);
  const snapshot = live.snapshot;
  // The start: a V2 postpone's new one, then the socket's, then REST's — a stale read never pulls it back (D2).
  const startAt = live.moved?.startAt ?? snapshot?.startAt ?? drop.startAt;
  const moved = live.moved !== null || Boolean(drop.postponedFromStartAt);
  const count = snapshot?.registeredCount ?? drop.registeredCount;
  const rules = snapshot ?? drop;
  const you = live.you;
  const maxBids = you?.maxBids ?? snapshot?.maxBids ?? dropMe?.maxBids;
  const entryPaidSantim = you?.entryPaidSantim ?? dropMe?.entryPaidSantim ?? null;
  const me = useQuery({ ...meQuery(api), enabled: signedIn });
  const smsOn = me.data?.preferences.smsReminders === true;
  /** B2 over the waiting room (phase 2), opened from Get ready with what is missing. */
  const [topupFor, setTopupFor] = useState<number | null>(null);
  // The user waits here for minutes: have the live room's page ready, so the start isn't a fetch on 3G (perf P1).
  const liveHref = dropHref("/drop/live", { id: dropId, code: drop.code ?? null });
  useEffect(() => {
    if (liveHref) router.prefetch(liveHref);
  }, [router, liveHref]);

  const ready = user
    ? readiness({
        ladderSantim: rules.ladderSantim,
        entryFeeSantim: rules.entryFeeSantim,
        spentSantim: user.spentSantim,
        bidsUsed: user.bidsUsed,
        balanceSantim: user.balanceSantim,
        maxBids,
      })
    : null;
  // The server's numbers don't add up, or no bid is left to place: no line rather than a made-up one.
  const cover: CoverState | null = user
    ? ready && ready.total > 0
      ? { kind: "known", ready }
      : null
    : userFailed
      ? { kind: "failed", onRetry: onUserRetry, retrying: userRetrying }
      : { kind: "checking" };
  const ladder = rules.ladderSantim;
  const topBid =
    ladder[Math.min(maxBids ?? ladder.length, ladder.length) - 1] ?? ladder.at(-1) ?? 0;
  const when = now === null ? null : dateLine(startAt, now, { ethiopian: true });

  return (
    <Shell
      right={
        user ? (
          <WalletChip
            balanceSantim={user.balanceSantim}
            low={ready !== null && ready.covered === 0}
            topup={flags.topup}
            href="/me/wallet/"
            Link={ShellLink}
          />
        ) : null
      }
    >
      <div data-waiting className={`flex flex-col gap-s-4 px-page-x ${STICKY_ACTION_BAR_SPACE}`}>
        <PrizeCard
          name={drop.product.name}
          imageUrl={drop.product.imageMedium ?? drop.product.image}
          prizeSantim={drop.product.referencePriceSantim ?? 0}
        />
        {moved && now !== null ? (
          <div data-moved className="-mx-page-x">
            <Banner tone="info" text={t("moved", { when: dateLine(startAt, now) })} />
          </div>
        ) : null}
        <section
          aria-labelledby="starts-in"
          className="flex flex-col items-center gap-s-3 rounded-v2-card bg-white p-s-5 text-center"
        >
          <h2 id="starts-in" className="text-caption font-bold text-text-3">
            {t("startsIn")}
          </h2>
          <StartBoxes startAt={startAt} serverOffsetMs={live.serverOffsetMs} />
          {when ? (
            <p data-when className="text-caption text-text-2">
              {t("when", { date: when, people: count })}
            </p>
          ) : null}
        </section>
        <RoomBoundary>
          <GetReady
            entryPaidSantim={entryPaidSantim}
            cover={cover}
            firstBidSantim={ladder[0] ?? 0}
            topBidSantim={topBid}
            smsOn={smsOn}
            onTopUp={flags.topup ? setTopupFor : null}
          />
        </RoomBoundary>
      </div>
      <StickyActionBar
        button={
          <Button disabled icon={<LockIcon className="size-4" />}>
            <StartsIn startAt={startAt} serverOffsetMs={live.serverOffsetMs} />
          </Button>
        }
        note={t("btnNote")}
      />
      {flags.topup && topupFor !== null ? (
        <Suspense fallback={null}>
          <TopupSheet
            open
            onClose={() => setTopupFor(null)}
            neededSantim={topupFor}
            signedIn={signedIn}
            onPaid={onPaid}
            returnFocus={() => document.querySelector<HTMLElement>("#get-ready")}
            deps={{ api, session, ...topup }}
          />
        </Suspense>
      ) : null}
    </Shell>
  );
}
