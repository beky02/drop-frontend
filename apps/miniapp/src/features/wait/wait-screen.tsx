"use client";

// C5 the waiting room, V2 (F29b; boards.md §1): the prize, the countdown to the start on the server's clock with the
// people in, and Get ready (the entry paid, N of M bids covered, the first bid, the clock rule, the SMS reminder when
// on). Nothing here charges. The gate (F07a/F13/F23a, kept) decides who waits here and where they go: `started` → the
// live room, replaced without a reload; an end, or a drop the funding gate stopped before 0.13.34 (POSTPONED) → the
// result (its refund); not registered → Detail. A postpone (`moved`; 0.13.34: always a new start) keeps the user here
// with the new countdown and the moved banner.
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
import { useDateLine, useT } from "@drop/i18n";
import { serverNowMs } from "@drop/core-ts";
import { useLiveDrop, useLiveResync, type LiveDrop } from "@drop/live";
import { ChevronLeftIcon, LockIcon, States, useNow } from "@drop/ui";
import {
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
import { SOCKET_OWNED_READ } from "../../lib/live";
import type { Session } from "../../lib/session";
import { useDropId } from "../../lib/use-drop-id";
import { useRetryWhenOnline } from "../../lib/use-retry-when-online";
import { readOnMountPastLifetime, useStaleUntilReadHere } from "../../lib/use-read-here";
import { useSettledSession } from "../../lib/use-settled-session";
import { ShellLink } from "../../shell/shell-link";
import type { TopupFlowDeps } from "../topup/use-topup-flow";
import { RoomBoundary } from "../live/room-boundary";
import { useRestDue } from "../live/use-rest-due";
import { useRoomUser } from "../live/use-room-user";
import type { UserState } from "../live/user-state";
import { GetReady } from "./components/get-ready";
import { StartBoxes, useToStart } from "./components/start-boxes";
import { coverOf } from "./cover";
import { waitLeaveFor } from "./leave-for";
import { useOnline } from "../../lib/use-online";
import { WaitOffline } from "./wait-offline";
import { BackLink } from "../../lib/back";
import { DropLookupError } from "../../components/drop-lookup-error";
import { LazyBoundary } from "../../components/lazy-boundary";
import { reportDesktopFailure, useDesktopFailed } from "../../shell/desktop-pages";
import { useDesktopLayout, useDesktopLoading } from "../../shell/use-desktop";
import { DISPLAY_UNTIL_CONFIG } from "../drop/content";
import { LazyDesktopWait } from "./desktop/desktop-wait-lazy";
import { WaitSkeleton } from "./desktop/wait-skeleton";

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
/** The page part of a link: the same page again (another query) isn't a second way out. */
const pageOf = (href: string): string => href.split("?")[0] ?? href;

/**
 * `/drop/wait?code=`, an old `?id=` sent on to it (F41; static export: read with `useSearchParams` inside `<Suspense>`). The exported HTML shows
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
        <Gutter>
          <DropLookupError drop={drop} />
        </Gutter>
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
  return (
    <WaitGate
      key={drop.id}
      dropId={drop.id}
      code={drop.code}
      api={api}
      session={session}
      topup={topup}
    />
  );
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
function WaitGate({
  dropId,
  code,
  api,
  session,
  topup,
}: { dropId: string; code: string | null } & Deps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { settled, signedIn } = useSettledSession(session);
  // Read on mount only without one or past its lifetime, never on a return (F57, F57c D3): the socket holds its live
  // fields here, and the effects below read it on a change. A join marks it stale for Detail, not for this page.
  const drop = useQuery({
    ...dropQuery(api, dropId),
    enabled: settled,
    ...SOCKET_OWNED_READ,
    refetchOnMount: readOnMountPastLifetime(DROP_STALE_MS),
  });
  // REST for the user's state only when the socket's `you` doesn't come (F57c D4: `useRestDue` below).
  const restDue = useState(false);
  const [readRest] = restDue;
  // Then both read, whatever the cache holds: REST's word counts only once it answered for this page (money M1 below),
  // so their lifetimes (F57) count only from an answer read here. Not on a return: the socket's `you` owns the user's
  // state while the waiting room follows the drop, and the live store reads REST when no `you` comes.
  const dropMeHereStale = useStaleUntilReadHere(DROP_ME_STALE_MS);
  const walletHereStale = useStaleUntilReadHere(WALLET_STALE_MS);
  const dropMe = useQuery({
    ...dropMeQuery(api, dropId),
    enabled: signedIn && readRest,
    staleTime: dropMeHereStale,
    ...SOCKET_OWNED_READ,
  });
  // The wallet goes out with the drop's state, not after it (perf P3); useRoomUser reads it from the cache.
  useQuery({
    ...walletQuery(api),
    enabled: signedIn && readRest,
    staleTime: walletHereStale,
    ...SOCKET_OWNED_READ,
  });
  // REST says SCHEDULED and not registered: that `sub` gets lifecycle messages only (0.13.0), no snapshot to wait for.
  const dropMeHere = useAnsweredHere(queryKeys.dropMe(dropId));
  const lifecycleOnly =
    drop.data?.status === "SCHEDULED" && dropMeHere && dropMe.data?.isRegistered === false;
  const live = useLiveDrop(dropId, { lifecycleOnly });
  useRestDue(live, signedIn, restDue);
  const resync = useLiveResync(dropId);
  // Started here, not in the waiting room below: `/wallet` and `/me` go out with the drop's read, not after it (perf P3).
  const room = useRoomUser(dropId, live, { api, session, readRest });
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
  // Every way out by the drop's code: its read's, else the page's own (F41 L1: never by id, never stuck on the read).
  const links = { id: dropId, code: drop.data?.code ?? code };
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
  // page again (another query) isn't a second way out.
  const [leaving, setLeaving] = useState<string | null>(null);
  if (target !== null && (leaving === null || pageOf(target) !== pageOf(leaving))) {
    setLeaving(target);
  }
  const replaced = useRef<string | null>(null);
  useEffect(() => {
    if (leaving === null || replaced.current === pageOf(leaving)) return;
    replaced.current = pageOf(leaving); // once per page, however often this runs (F07a AC 2's "once")
    router.replace(leaving);
  }, [leaving, router]);
  // The drop changed under its cached read (an end, or a move): marked stale, not read here, so the next page (the
  // result, Detail) reads it fresh. After a cancel its `me` and the wallet are the live provider's to read again,
  // spread over 0–2 s (contract 0.6.0; review Q2, C2). A move changes nothing in `me` (entries carry over, nothing
  // refunded): no read for it (F59 review C5/L3, the owner's API calls only when needed).
  const changed = live.end ?? live.moved;
  useEffect(() => {
    if (changed === null) return;
    void queryClient.invalidateQueries({
      queryKey: dropQuery(api, dropId).queryKey,
      refetchType: "none",
    });
  }, [changed, queryClient, api, dropId]);
  // A move only a fresh snapshot carries (made while the socket was cut off: the snapshot that answers the new `sub` has
  // the new start, but no `postponed` came, so no `moved`, and no `postponedFromStartAt`): read the drop again, once
  // per change, for the moved banner (F43b). A `postponed` the socket heard shows the banner itself and reads nothing
  // (F29b Q2). Until the read answers, the snapshot's start shows (a stale read never wins).
  const socketStart =
    snapshot?.status === "SCHEDULED" && live.moved === null ? Date.parse(snapshot.startAt) : null;
  const restStart = drop.data ? Date.parse(drop.data.startAt) : null;
  useEffect(() => {
    if (socketStart === null || restStart === null || socketStart === restStart) return;
    void queryClient.invalidateQueries({ queryKey: dropQuery(api, dropId).queryKey });
  }, [socketStart, restStart, queryClient, api, dropId]);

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
    // No session, so no live ticket (0.13.0, F23 Q2; also 0.13.16's rule, F30c's sync): the sign-in error.
    return (
      <Shell>
        <Gutter>
          <NoSession session={session} />
        </Gutter>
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
        <Gutter>
          <WaitReplaced />
        </Gutter>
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
          <Gutter>
            <States state="offline" onRetry={retry} retryBusy={drop.isFetching} />
          </Gutter>
        ) : code === "NOT_FOUND" || code === "VALIDATION" ? (
          <NotFound />
        ) : (
          <Gutter>
            <GenericError onRetry={retry} busy={drop.isFetching} />
          </Gutter>
        )}
      </Shell>
    );
  }
  return <WaitLoading />;
}

/**
 * The page around every state: the board's app bar (boards.md §1.3: back to My drops, the 20/26 title, the WalletChip in
 * the room) on the paper, never cut: the kit's BackBar truncates its 22 px title, and "መጠባበቂያ ክፍል" didn't fit beside a
 * four-digit balance (review D1). It wraps instead.
 */
function Shell({
  children,
  right,
  desktopHidden = false,
}: {
  children: ReactNode;
  right?: ReactNode;
  /** Hidden from 1024 px, where the desktop page (or its skeleton) shows (F107). */
  desktopHidden?: boolean;
}) {
  const t = useT("waitingRoom");
  const common = useT("common");
  return (
    <main
      className={`mx-auto flex min-h-dvh max-w-md flex-col bg-paper ${desktopHidden ? "lg:hidden" : ""}`}
    >
      <header className="sticky top-0 z-10 flex min-h-14 shrink-0 items-center gap-s-1 bg-paper pr-s-5 pl-s-1">
        <BackLink
          href={BACK}
          aria-label={common("back")}
          className="flex size-12 shrink-0 items-center justify-center rounded-pill text-text focus-ring"
        >
          <ChevronLeftIcon className="size-6" />
        </BackLink>
        <h1 className="min-w-0 flex-1 text-h3 text-text">{t("title")}</h1>
        {right}
      </header>
      {children}
    </main>
  );
}

/** The page's side gutter around a state that brings none (review D2: Try again inside the 16 px margin). */
function Gutter({ children }: { children: ReactNode }) {
  return <div className="px-page-x">{children}</div>;
}

/**
 * The loading state: the phone's skeleton, and from 1024 px the desktop page's (CSS, before the width is known: F98's
 * rule, desktop-shaped from the first paint; F107).
 */
function WaitLoading() {
  const desktopLoading = useDesktopLoading();
  const failed = useDesktopFailed();
  return (
    <>
      <Shell desktopHidden={!failed}>
        <div aria-busy="true" className="flex flex-col gap-s-4 px-page-x pt-s-2">
          <Skeleton className="h-23 rounded-v2-card" />
          <Skeleton className="h-34 rounded-v2-card" />
          <Skeleton className="h-60 rounded-v2-card" />
        </div>
      </Shell>
      {desktopLoading ? (
        <div className="hidden lg:block">
          <WaitSkeleton />
        </div>
      ) : null}
    </>
  );
}

/**
 * On the way out: nothing of the waiting room. On the way to the live room it is the live room's own loading state
 * (its sr-only heading, a skeleton), so the next page takes over without a change.
 */
function Leaving({ toLive }: { toLive: boolean }) {
  const t = useT();
  const desktopLoading = useDesktopLoading();
  const failed = useDesktopFailed();
  const title = toLive ? t("live.roomTitle") : t("waitingRoom.title");
  return (
    <>
      <main
        aria-busy="true"
        className={`mx-auto flex min-h-dvh max-w-md flex-col bg-paper ${failed ? "" : "lg:hidden"}`}
      >
        <h1 className="sr-only">{title}</h1>
        <div className="h-14" />
        <div className="flex flex-col gap-s-4 px-page-x pt-s-2">
          <Skeleton className="h-23 rounded-v2-card" />
          <Skeleton className="h-34 rounded-v2-card" />
        </div>
      </main>
      {/* From 1024 px this page's desktop shape, never the phone's, until the next page draws its own (plan D16). */}
      {desktopLoading ? (
        <div className="hidden lg:block">
          <h1 className="sr-only">{title}</h1>
          <WaitSkeleton />
        </div>
      ) : null}
    </>
  );
}

/**
 * 4409: the server replaced this connection and the contract says not to reconnect, so "Try again" is the user's tap: a
 * reload online; offline it is heard (busy) and carried out once the device is back (F43c, the room's hook).
 */
function WaitReplaced() {
  const { waiting, retry } = useRetryWhenOnline(reloadPage);
  return <GenericError busy={waiting} focusTitle onRetry={retry} />;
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

/**
 * "Starts in m:ss" on the disabled button, on the same countdown as the boxes (days first from one day). Offline it is
 * dimmed as the boxes are, by weight: the disabled button keeps its colour (review D2).
 */
function StartsIn({
  startAt,
  serverOffsetMs,
  stale = false,
}: {
  startAt: string;
  serverOffsetMs: number | null;
  stale?: boolean;
}) {
  const t = useT("waitingRoom");
  const wait = useT("wait");
  const left = useToStart(startAt, serverOffsetMs);
  const clock =
    left === null
      ? "–:––"
      : left.days > 0
        ? `${wait("days", { days: left.days })} ${left.clock}`
        : left.clock;
  return stale ? (
    <span data-stale="" className="font-medium">
      {t("btn", { clock })}
    </span>
  ) : (
    <>{t("btn", { clock })}</>
  );
}

/** The server's time for the day words ("Today", "Tomorrow"), the phone's until its offset is known (review L2). */
function useServerNow(serverOffsetMs: number | null): number | null {
  const now = useNow(60_000);
  if (now === null) return null;
  return serverOffsetMs === null
    ? now
    : serverNowMs({ clientNowMs: now, serverOffsetMs: Math.round(serverOffsetMs) });
}

/** "{date} · N people in" under the boxes: its own minute tick, so only it re-renders (review Q4). */
function WhenLine({
  startAt,
  count,
  serverOffsetMs,
}: {
  startAt: string;
  count: number;
  serverOffsetMs: number | null;
}) {
  const t = useT("waitingRoom");
  const dateLine = useDateLine();
  const now = useServerNow(serverOffsetMs);
  if (now === null) return null;
  return (
    <p data-when className="text-caption text-text-2">
      {t("when", { date: dateLine(startAt, now, { ethiopian: true }), people: count })}
    </p>
  );
}

/** The approved moved line above the countdown (the owner's answer 1), on its own minute tick (Q4). */
function MovedBanner({
  startAt,
  serverOffsetMs,
  bleed = true,
}: {
  startAt: string;
  serverOffsetMs: number | null;
  /** The phone's full-width banner (out of the page's gutter); the desktop page's sits in its column. */
  bleed?: boolean;
}) {
  const t = useT("waitingRoom");
  const dateLine = useDateLine();
  const now = useServerNow(serverOffsetMs);
  if (now === null) return null;
  return (
    <div data-moved className={bleed ? "-mx-page-x" : undefined}>
      <Banner tone="info" text={t("moved", { when: dateLine(startAt, now) })} />
    </div>
  );
}

/**
 * Get ready from the user's state: `readiness` (core-ts) runs here, under the room's boundary, so numbers outside the
 * contract cost this list, never the countdown, the bar or the hand-over on `started` (review Q1, as V1's card).
 */
function GetReadyFor({
  user,
  userFailed,
  onUserRetry,
  userRetrying,
  rules,
  maxBids,
  entryPaidSantim,
  smsOn,
  onTopUp,
}: {
  user: UserState | null;
  userFailed: boolean;
  onUserRetry: () => void;
  userRetrying: boolean;
  rules: { ladderSantim: number[]; entryFeeSantim: number; maxSpendSantim: number };
  maxBids: number | undefined;
  entryPaidSantim: number | null;
  smsOn: boolean;
  onTopUp: ((neededSantim: number) => void) | null;
}) {
  const ladder = rules.ladderSantim;
  const cover = coverOf({ user, userFailed, onUserRetry, userRetrying, rules, maxBids });
  const topBid =
    ladder[Math.min(maxBids ?? ladder.length, ladder.length) - 1] ?? ladder.at(-1) ?? 0;
  return (
    <GetReady
      entryPaidSantim={entryPaidSantim}
      cover={cover}
      firstBidSantim={ladder[0] ?? 0}
      topBidSantim={topBid}
      maxSpendSantim={rules.maxSpendSantim}
      smsOn={smsOn}
      onTopUp={onTopUp}
    />
  );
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
  const online = useOnline(); // F66a: the offline sign
  // The countdown dims while the phone is offline or the socket is quiet or cut off (Detail's rule, F43b; F66b L1):
  // it keeps counting on the server's time. The banner stays the phone's own offline sign.
  const stale = !online || live.connection === "stale" || live.connection === "offline";
  const t = useT("waitingRoom");
  const router = useRouter();
  const { signedIn } = useSettledSession(session);
  const config = useConfig(api);
  const { flags } = config;
  const display = (config.fromServer ? config.display : null) ?? DISPLAY_UNTIL_CONFIG;
  const desktop = useDesktopLayout();
  const failed = useDesktopFailed();
  const snapshot = live.snapshot;
  // The start: the socket's snapshot (it holds a move: the snapshot always wins, review L1), then a V2 postpone's new
  // one (lifecycle only: no snapshot), then REST's — a stale read never pulls a move back (D2).
  const startAt = snapshot?.startAt ?? live.moved?.startAt ?? drop.startAt;
  const moved = live.moved !== null || Boolean(drop.postponedFromStartAt);
  const count = snapshot?.registeredCount ?? drop.registeredCount;
  const rules = snapshot ?? drop;
  const you = live.you;
  const maxBids = you?.maxBids ?? snapshot?.maxBids ?? dropMe?.maxBids;
  // The last `you`'s while a resubscribe has cleared it (review L3): the server's, said on this page.
  const [lastEntry, setLastEntry] = useState<number | null>(null);
  if (you && you.entryPaidSantim !== lastEntry) setLastEntry(you.entryPaidSantim);
  const entryPaidSantim = you?.entryPaidSantim ?? lastEntry ?? dropMe?.entryPaidSantim ?? null;
  const me = useQuery({ ...meQuery(api), enabled: signedIn });
  const smsOn = me.data?.preferences.smsReminders === true;
  /** B2 over the waiting room (phase 2), opened from Get ready with what is missing. */
  const [topupFor, setTopupFor] = useState<number | null>(null);
  // Mounted from its first opening on, so a top-up still running shows as running when it opens again (review Q5).
  const [sheetMounted, setSheetMounted] = useState(false);
  const openTopup = (neededSantim: number) => {
    setTopupFor(neededSantim);
    setSheetMounted(true);
  };
  // The user waits here for minutes: have the live room's page ready, so the start isn't a fetch on 3G (perf P1).
  const liveHref = dropHref("/drop/live", { id: dropId, code: drop.code ?? null });
  useEffect(() => {
    if (liveHref) router.prefetch(liveHref);
  }, [router, liveHref]);
  // The chip's amber: the balance can't pay the next fee (the room's rule), from the server's numbers, no maths here.
  const low = user !== null && user.balanceSantim < (rules.ladderSantim[user.bidsUsed] ?? 0);
  const price = drop.product.referencePriceSantim;

  const onTopUp = flags.topup ? openTopup : null;
  const notices = (
    <>
      {/* Home's place: under the app bar, before the prize (review D1). */}
      <WaitOffline online={online} />
      {moved ? (
        <MovedBanner startAt={startAt} serverOffsetMs={live.serverOffsetMs} bleed={false} />
      ) : null}
    </>
  );
  const sheet =
    flags.topup && sheetMounted ? (
      <Suspense fallback={null}>
        <TopupSheet
          open={topupFor !== null}
          onClose={() => setTopupFor(null)}
          neededSantim={topupFor ?? undefined}
          signedIn={signedIn}
          onPaid={onPaid}
          returnFocus={() =>
            document.querySelector<HTMLElement>(desktop ? "#before-title" : "#get-ready")
          }
          deps={{ api, session, ...topup }}
        />
      </Suspense>
    ) : null;
  // The phone body (the boards at 360 px); `hidden` from 1024 px, where the desktop page shows.
  const phone = (hidden: boolean) => (
    <Shell
      desktopHidden={hidden}
      right={
        user ? (
          <WalletChip
            balanceSantim={user.balanceSantim}
            low={low}
            topup={flags.topup}
            href="/me/wallet/"
            Link={ShellLink}
          />
        ) : (
          // The chip's room while the balance loads, so the title doesn't move when it lands (review D6).
          <span aria-hidden="true" className="h-10 w-24 shrink-0" />
        )
      }
    >
      <div
        data-waiting
        className={`flex flex-col gap-s-4 px-page-x pt-s-2 ${STICKY_ACTION_BAR_SPACE}`}
      >
        {/* Home's place: under the app bar, before the prize (review D1). */}
        <WaitOffline online={online} />
        {/* No prize line without the server's price: never an ETB 0 it didn't send (review M1, as the live room). */}
        {price !== null ? (
          <PrizeCard
            name={drop.product.name}
            imageUrl={drop.product.imageMedium ?? drop.product.image}
            prizeSantim={price}
          />
        ) : null}
        {moved ? <MovedBanner startAt={startAt} serverOffsetMs={live.serverOffsetMs} /> : null}
        <section
          aria-labelledby="starts-in"
          className="flex flex-col items-center gap-s-3 rounded-v2-card bg-white p-s-5 text-center"
        >
          <h2 id="starts-in" className="text-caption font-bold text-text-3">
            {t("startsIn")}
          </h2>
          {/* Offline (F66a): the clock keeps counting on the server's time, its digits dimmed (F43b's way, not opacity). */}
          <StartBoxes startAt={startAt} serverOffsetMs={live.serverOffsetMs} stale={stale} />
          <WhenLine startAt={startAt} count={count} serverOffsetMs={live.serverOffsetMs} />
        </section>
        <RoomBoundary>
          <GetReadyFor
            user={user}
            userFailed={userFailed}
            onUserRetry={onUserRetry}
            userRetrying={userRetrying}
            rules={rules}
            maxBids={maxBids}
            entryPaidSantim={entryPaidSantim}
            smsOn={smsOn}
            onTopUp={onTopUp}
          />
        </RoomBoundary>
      </div>
      <StickyActionBar
        button={
          <Button disabled icon={<LockIcon className="size-4" />}>
            <StartsIn startAt={startAt} serverOffsetMs={live.serverOffsetMs} stale={stale} />
          </Button>
        }
        note={t("btnNote")}
      />
    </Shell>
  );

  // From 1024 px the desktop board (its own chunk; the phone body if it can't load), fed the values above: the gate, the
  // socket and the reads stay here, so the chunk never delays the move to the live room (F107).
  if (desktop) {
    return (
      <>
        <LazyBoundary
          fallback={phone(false)}
          holding={<WaitSkeleton />}
          onFail={reportDesktopFailure}
        >
          <LazyDesktopWait
            drop={drop}
            startAt={startAt}
            count={count}
            serverOffsetMs={live.serverOffsetMs}
            stale={stale}
            rules={rules}
            maxBids={maxBids}
            entryPaidSantim={entryPaidSantim}
            user={user}
            userFailed={userFailed}
            onUserRetry={onUserRetry}
            userRetrying={userRetrying}
            onTopUp={onTopUp}
            display={display}
            notices={notices}
          />
        </LazyBoundary>
        {sheet}
      </>
    );
  }
  return (
    <>
      {phone(!failed)}
      {sheet}
    </>
  );
}
