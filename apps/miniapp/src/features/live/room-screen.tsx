"use client";

// The live room V2 (F28a; the boards V2Live*, F1): only a registered player gets it — a lobby answer goes to the join
// sheet (or Detail), a scheduled drop to the waiting room, an ended one to the result (room-access). Every state from
// the server: the snapshot and `you` from `useLiveDrop`, the REST user state while there is no `you` (F06 plan D1).
// The bid locks until its 201/409 and says "Still checking" past the decision ceiling (use-bid, O26). No sheet opens
// here (O38). The clock and the ages tick in their own components on the shared ticker.
import {
  WALLET_STALE_MS,
  dropMeQuery,
  dropQuery,
  meQuery,
  walletQuery,
  type ApiClient,
  type Schemas,
} from "@drop/api";
import { useFormatEtb, useFormatNumber, useT } from "@drop/i18n";
import {
  useLiveDrop,
  useLiveResync,
  type Connection,
  type LiveDrop,
  type Snapshot,
} from "@drop/live";
import { ChevronLeftIcon, States, noBreak, useNow, useNowSelect } from "@drop/ui";
import { Banner, PrizeCard } from "@drop/ui/kit";
import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Suspense,
  lazy,
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { GenericError } from "../../components/generic-error";
import { useConfig } from "../../config/use-config";
import { api as appApi, session as appSession } from "../../lib/api";
import { dropHref } from "../../lib/links";
import { reloadPage } from "../../lib/reload";
import { SOCKET_OWNED_READ, YOU_WAIT_MS } from "../../lib/live";
import type { Session } from "../../lib/session";
import { useDropId } from "../../lib/use-drop-id";
import { useRetryWhenOnline } from "../../lib/use-retry-when-online";
import { useStaleUntilReadHere } from "../../lib/use-read-here";
import { useSettledSession } from "../../lib/use-settled-session";
import { ShellLink } from "../../shell/shell-link";
import { useDevicePrefs } from "../../state/device-prefs";
import { useToasts } from "../../state/toasts";
import { useOutbidWhileAway } from "./use-outbid-away";
import type { TopupFlowDeps } from "../topup/use-topup-flow";
import { lateSeconds } from "./bid-answer";
import { BidBar } from "./components/bid-bar";
import { BidFeed } from "./components/bid-feed";
import { LeaderBlock } from "./components/leader-block";
import { PhaseBanner, phaseKindOf } from "./components/phase-line";
import { RoomBar } from "./components/room-bar";
import { roomExit } from "./room-access";
import { RoomBoundary } from "./room-boundary";
import { useRoomFeedback } from "./room-feedback";
import { unlockSound } from "./room-sound";
import { isFinalPhase, isLeading, roomState, type RoomButton } from "./room-state";
import { useBid, useBidRoom, type LastBid } from "./use-bid";
import { useRestDue } from "./use-rest-due";
import { useRoomUser } from "./use-room-user";
import { BackLink } from "../../lib/back";
import { DropLookupError } from "../../components/drop-lookup-error";

/**
 * Phase 2's room top-up (`flags.topup`, F04g): never in the first load, never rendered in phase 1. Its copy comes with it
 * (F73: not in the room's page).
 */
const TopupSheet = lazy(() =>
  import("./room-topup-sheet").then((module) => ({ default: module.RoomTopupSheet })),
);

export interface LiveRoomDeps {
  api?: ApiClient;
  session?: Session;
  /** Phase 2's top-up sheet: the bridge, the kept-order store and the polling; the app's own by default. */
  topup?: Omit<TopupFlowDeps, "api" | "session">;
}
type Deps = Required<Omit<LiveRoomDeps, "topup">> & Pick<LiveRoomDeps, "topup">;

const RUNNING = new Set<Snapshot["status"]>(["LIVE", "PAUSED"]);

/**
 * `/drop/live?code=`, an old `?id=` sent on to it (F41; static export: read with `useSearchParams` inside `<Suspense>`). The exported HTML shows
 * the loading state with the room's heading until the script runs.
 */
export function LiveRoute(deps: LiveRoomDeps) {
  return (
    <Suspense fallback={<RoomLoading />}>
      <LiveFromUrl {...deps} />
    </Suspense>
  );
}

function LiveFromUrl({ api = appApi, session = appSession, topup }: LiveRoomDeps) {
  const drop = useDropId(api);
  if (drop.kind === "resolving") return <RoomLoading />;
  if (drop.kind === "error") {
    return (
      <RoomShell>
        <DropLookupError drop={drop} />
      </RoomShell>
    );
  }
  if (drop.kind !== "id") return <RoomNotFound />;
  // Another drop is another room: nothing of this one's state carries over.
  return (
    <RoomGate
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
 * The connection as the room shows it. Once the socket stopped following the drop (4409, NOT_FOUND) it says nothing
 * more about it, however long the bid's hold keeps the room up: dimmed, locked and never "you're leading" (F06f L1).
 */
function shownConnection(live: LiveDrop): Connection {
  return live.stopped === null ? live.connection : "stale";
}

/**
 * After the first ask again at once, the waits before each next one while the socket still answers the lobby; the
 * last is the last ask's own wait for its answer, before Try again.
 */
const RESYNC_WAITS_MS = [1_000, 2_000, 4_000, 4_000] as const;

/** The server answered as to someone who hasn't paid: the lobby (B21), or before B21 a snapshot not registered. */
const notJoinedOf = (live: LiveDrop) =>
  live.serverOffsetMs !== null && (live.mode === "lobby" || live.snapshot?.isRegistered === false);

/**
 * After a close, the most the room waits before it opens the result (F75 D1): a delay picked once per room in
 * [0, this), so 10,000 players' result reads spread over ten seconds instead of one.
 */
export const CLOSE_SPREAD_MS = 10_000;

/**
 * This room's delay after a close: random below `CLOSE_SPREAD_MS`. Mock builds only: a test sets it exactly with
 * `sessionStorage["drop.mocks.closeDelayMs"]` (e2e/fixtures.ts sets 0 for every test but F75's own).
 */
function closeDelayMs(): number {
  if (process.env.NEXT_PUBLIC_API_MODE === "mock") {
    try {
      const set = window.sessionStorage.getItem("drop.mocks.closeDelayMs");
      if (set !== null && /^\d{1,6}$/.test(set)) return Number(set);
    } catch {
      // storage refused: the real spread
    }
  }
  return Math.floor(Math.random() * CLOSE_SPREAD_MS);
}

/** Whether the room has shown the drop running on this page (a snapshot LIVE or PAUSED): only then a close waits. */
function useShownRunning(live: LiveDrop): boolean {
  const running = live.snapshot !== null && RUNNING.has(live.snapshot.status);
  const [shown, setShown] = useState(running);
  if (running && !shown) setShown(true);
  return shown;
}

/**
 * `exit`, held back by this room's delay when `spread` (F75 D1): the room keeps showing (its end: the clock at 0:00,
 * the bar's Ended) until the delay since an exit first appeared has passed, whatever its link turns into meanwhile (the
 * drop's read can turn `?id=` into `?code=`, review Q5). The delay is picked once per room.
 */
function useSpreadExit(exit: string | null, spread: boolean): string | null {
  const [delayMs] = useState(closeDelayMs);
  const [released, setReleased] = useState(false);
  const holding = exit !== null && spread && delayMs > 0 && !released;
  useEffect(() => {
    if (!holding) return;
    const timer = setTimeout(() => setReleased(true), delayMs);
    return () => clearTimeout(timer);
  }, [holding, delayMs]);
  return holding ? null : exit;
}

/**
 * Reads only what decides which screen shows (loading, offline, a way out, the room). The way out waits while a bid
 * of this user is in flight or its toast shows (F06b B8): "Too late." is seen before the result.
 */
function RoomGate({ dropId, code, ...deps }: { dropId: string; code: string | null } & Deps) {
  const { settled, signedIn } = useSettledSession(deps.session);
  // Not read again on a return (F57), nor on mount when the cache has it (F75 D5: at the start every player's room
  // mounts in the same second; F71 put the `started` event's status into it): the socket holds the drop here. Read on
  // mount when the cache says it hasn't started, since the room picks its `sub` from it.
  const drop = useQuery({
    ...dropQuery(deps.api, dropId),
    enabled: settled,
    ...SOCKET_OWNED_READ,
    refetchOnMount: (query) => query.state.data?.status === "SCHEDULED",
  });
  // The socket answered the lobby once on this page: REST's word decides from here (F75 D5).
  const [lobbySeen, setLobbySeen] = useState(false);
  // REST's "joined": the user's own `GET /drops/{id}/me` (the drop's read is the shared, token-less one since B31, F64),
  // the key the room's user state reads (one call for both), held by the socket here as the drop is. Read only for the
  // two decisions that need it (F75 D5): the lobby, and a drop the cache says hasn't started (which `sub`).
  const mine = useQuery({
    ...dropMeQuery(deps.api, dropId),
    enabled: signedIn && (lobbySeen || drop.data?.status === "SCHEDULED"),
    ...SOCKET_OWNED_READ,
    refetchOnMount: true, // a decision: read on mount past its lifetime (R2's exception)
  });
  /** REST's word on whether the user is in; undefined until it has answered (signed out: not in). */
  const restJoined = signedIn ? mine.data?.isRegistered : false;
  // REST's word: SCHEDULED and not registered → the socket sends lifecycle messages only (0.13.0), no snapshot. Until
  // REST says joined, too (F64 review L2): a scheduled drop's room sends everyone to the waiting room, and a room sub
  // left waiting for a snapshot that never comes would replace its socket (a ticket) on a slow `/me`.
  const lifecycleOnly = drop.data?.status === "SCHEDULED" && restJoined !== true;
  const live = useLiveDrop(dropId, { lifecycleOnly });
  const router = useRouter();
  const { hold, onBreak } = useBidRoom(dropId, deps);
  const [breakOver, setBreakOver] = useState<number | null>(null);
  const status = live.status ?? (lifecycleOnly ? "SCHEDULED" : null);
  // The socket answers as to someone who hasn't paid (the lobby). That decides only once REST, read fresh, agrees: a
  // live join that just landed leaves the socket on the lobby Detail followed and REST mid-refetch (main's
  // live-joined-toast, 29 Nov; F28a L3). While REST says joined, ask the socket again for the room (as the waiting
  // room's D5): at once, then after each wait of RESYNC_WAITS_MS but the last, with REST read again (a lagging replica
  // can answer the lobby again, F12a L1); after the last wait, the error with Try again, never an endless spinner.
  // Meanwhile the room loads, never shown (rule 11).
  const lobby = notJoinedOf(live);
  if (lobby && !lobbySeen) setLobbySeen(true);
  const restSaysJoined = restJoined === true;
  const notJoined =
    lobby &&
    restJoined === false &&
    drop.data !== undefined &&
    !drop.isFetching &&
    !(signedIn && mine.isFetching);
  const askAgain = lobby && restSaysJoined;
  const resync = useLiveResync(dropId);
  // REST read again on each ask: the user's own state, which says whether they are in (not the drop's status: the
  // socket's, F64).
  const rereadJoined = mine.refetch;
  const [asked, setAsked] = useState(0);
  // A lobby spell that ends (the room came, or REST disagrees) puts the ladder back at its start, so a later spell (a
  // reconnect answered by a lagging replica) asks at once and gets every wait again (F12f, live-clock L1). Adjusted
  // while rendering, never from an effect.
  const [wasAsking, setWasAsking] = useState(askAgain);
  if (askAgain !== wasAsking) {
    setWasAsking(askAgain);
    if (!askAgain) setAsked(0);
  }
  const gaveUp = askAgain && asked > RESYNC_WAITS_MS.length;
  useEffect(() => {
    if (!askAgain || asked > RESYNC_WAITS_MS.length) return;
    // The last step asks nothing: it gives the last ask's answer its wait (F12a's spec review note).
    const last = asked === RESYNC_WAITS_MS.length;
    const step = () => {
      if (!last) {
        if (asked > 0) void rereadJoined();
        resync();
      }
      setAsked((n) => n + 1);
    };
    if (asked === 0) return step();
    const timer = setTimeout(step, RESYNC_WAITS_MS[asked - 1]);
    return () => clearTimeout(timer);
  }, [askAgain, asked, resync, rereadJoined]);
  const anyExit = hold
    ? null
    : roomExit({
        status,
        end: live.end?.type ?? null,
        notJoined,
        joinOpen: drop.data ? (drop.data.joinOpen ?? status === "LIVE") : null,
        // The page's own code until (or unless) the drop's read answers: every exit is by code (F41 L1).
        drop: { id: dropId, code: drop.data?.code ?? code },
      });
  // After a close the room shows its end for its own random delay before the result's read (F75 D1): 10,000 players
  // don't read in the same second. Only a room that showed the drop running waits; a cancel goes at once.
  const shownRunning = useShownRunning(live);
  const cancelled = live.end?.type === "cancelled" || status === "CANCELLED";
  const exit = useSpreadExit(
    anyExit,
    shownRunning && !cancelled && anyExit?.startsWith("/drop/result") === true,
  );
  useEffect(() => {
    if (exit) router.replace(exit);
  }, [exit, router]);

  if (exit) return <RoomLoading />;
  // No session: no ticket (0.13.0: no spectators). Signing in again is the way back (F23 Q2).
  if (live.stopped === "noSession") return <RoomNoSession session={deps.session} />;
  const shown = live.snapshot !== null && live.serverOffsetMs !== null;
  // The socket's own answers (F05g): they wait for the bid's answer and its toast when the room is there (L2).
  const stopped = hold && shown ? null : live.stopped;
  if (stopped === "notFound") return <RoomNotFound focusTitle />;
  if (stopped === "replaced") return <RoomReplaced />;
  // The lobby, whatever REST says or until it has: never the room (rule 11).
  if (!hold && gaveUp) return <RoomStuck onRetry={() => setAsked(0)} />;
  // The lobby waits for REST's word: a drop read that failed for good offers Try again, never a spinner (F12a L2).
  const restFailed =
    (drop.isError && drop.data === undefined) || (mine.isError && mine.data === undefined);
  if (!hold && lobby && restFailed)
    return (
      <RoomStuck
        onRetry={() => {
          if (drop.isError) void drop.refetch();
          if (mine.isError) void mine.refetch();
        }}
        busy={drop.isFetching || mine.isFetching}
      />
    );
  if (!hold && lobby) return <RoomLoading />;
  if (!shown) {
    if (live.connection === "offline") return <RoomOffline />;
    return <RoomLoading />;
  }
  if (onBreak && onBreak.answeredAt !== breakOver) {
    return (
      <RoomBreak
        last={onBreak}
        serverOffsetMs={live.serverOffsetMs}
        api={deps.api}
        session={deps.session}
        onEnded={() => setBreakOver(onBreak.answeredAt)}
      />
    );
  }
  return (
    <Room
      dropId={dropId}
      {...deps}
      product={drop.data ?? null}
      backFromBreak={breakOver !== null}
    />
  );
}

/** The time left on the shared ticker (core-ts through the live view, with the server's offset). */
function useRoomClock(live: LiveDrop, over: boolean): number | null {
  const now = useNow(250);
  return over ? 0 : now === null ? null : live.remainingMs(now);
}

/**
 * 0:00 on the shared ticker for the snapshot this render holds, re-rendering the room only when it flips, never every
 * tick. Worked out in the render itself (F55, F12g L1): a reconnect's snapshot that moves the deadline on reopens the
 * room in its own render, never one render of "ended" first (F43 room 4e, review L1), and one whose deadline has passed
 * too is ended in its first render, never one render of Bid.
 */
function useClockAtZero(live: LiveDrop): boolean {
  return useNowSelect(250, (now) => {
    const left = now === null ? null : live.remainingMs(now);
    return left !== null && left <= 0;
  });
}

type Biddable = Extract<RoomButton, { state: "ready" | "back" }>;

/**
 * The answers whose toast was pushed. The bid's mutation outlives the room (its cache, the page's life), so the mark
 * does too: a remount (Back and forward, G6, a hand-over) never pushes an answer again (review M1/Q1/L2).
 */
const toasted = new WeakSet<object>();

/**
 * The words for a bid's answer, pushed once to the toasts store (the kit's ToastHost): only after the server spoke,
 * and only within the answer's own toast window (`bidding.toast`: a room that mounts after it shows no old toast).
 */
function useBidToasts(last: LastBid | null) {
  const t = useT("live");
  const room = useT("liveRoom");
  const formatEtb = useFormatEtb();
  const formatNumber = useFormatNumber();
  const push = useToasts((state) => state.push);
  useEffect(() => {
    if (!last || toasted.has(last.origin)) return;
    toasted.add(last.origin);
    const { answer } = last;
    switch (answer.kind) {
      case "placed":
        // The fee alone: a toast can't take back "· you're leading" when a newer bid lands while it shows (rule 2);
        // the leader block and the button say who leads, from the server's `you`.
        push({
          title: t("placedTitle", { n: answer.bidNumber }),
          body: noBreak(formatEtb(answer.feeSantim)),
          tone: "success",
        });
        return;
      case "tooLate":
        push({
          title: t("toastTitle"),
          body:
            answer.lateByMs === null
              ? t("toastBodyNoTime")
              : t("toastBody", { seconds: formatNumber(lateSeconds(answer.lateByMs)) }),
          tone: "info",
        });
        return;
      // A definite refusal: "Bid not placed. You weren't charged." (O26; the reason lines aren't approved yet).
      case "feeChanged":
      case "flagOff":
      case "failed":
        push({ title: room("refused"), tone: "info" });
        return;
      // A lost answer: never "not charged" (O26).
      case "unknown":
        push({ title: t("unknownTitle"), body: t("unknownBody"), tone: "info" });
        return;
      default:
        return;
    }
  }, [last, push, t, room, formatEtb, formatNumber]);
}

const Room = memo(function Room({
  dropId,
  api,
  session,
  topup,
  product,
  backFromBreak,
}: { dropId: string; product: Schemas["DropDetail"] | null; backFromBreak: boolean } & Deps) {
  const t = useT("live");
  const live = useLiveDrop(dropId);
  const snapshot = live.snapshot!;
  const serverOffsetMs = live.serverOffsetMs!;
  // The cached copy, never read on mount (F75 D5: at the start every player's room mounts in the same second).
  const { flags } = useConfig(api, { readOnMount: false });
  const { signedIn } = useSettledSession(session);
  const bidding = useBid(dropId, { api, session });
  // REST for the user's state only when the socket's `you` doesn't come (F75 D4, the waiting room's rule), or after a
  // refused bid that may have moved the next fee (the server's numbers then; "too late" changes nothing).
  const restDue = useState(false);
  const [readRest, setRestDue] = restDue;
  // Only while the drop runs: an ended drop moved nothing of the user's money, and the room waits on its end before the
  // result (F75 D7; review L2: a resync during that wait gets a snapshot with no `you`).
  const running = live.end === null && RUNNING.has(snapshot.status);
  useRestDue(live, signedIn && running, restDue);
  // An answer from this page only: the bid's mutation outlives the room, and an old refusal isn't news on a return.
  const [mountedAt] = useState(() => Date.now());
  const answer = bidding.last && bidding.last.answeredAt >= mountedAt ? bidding.last.answer : null;
  if (answer && answer.kind !== "placed" && answer.kind !== "tooLate" && !readRest) {
    setRestDue(true);
  }
  // The user's own 201 whose `you` (its seq or later) didn't come within `YOU_WAIT_MS`: the server's receipts from REST
  // (F51, F57; the live store's `noYou` marks them for it). Once that `you` came, a later resubscribe (which clears the
  // `you`) is `useRestDue`'s to judge, never this wait again (review L1).
  const placedSeq = answer?.kind === "placed" ? answer.seq : null;
  const youSeq = live.you?.seq ?? null;
  const [placedYouCame, setPlacedYouCame] = useState<number | null>(null);
  if (placedSeq !== null && youSeq !== null && youSeq >= placedSeq && placedYouCame !== placedSeq) {
    setPlacedYouCame(placedSeq);
  }
  const awaitingPlacedYou =
    running && !readRest && placedSeq !== null && placedYouCame !== placedSeq;
  useEffect(() => {
    if (!awaitingPlacedYou) return;
    const timer = setTimeout(() => setRestDue(true), YOU_WAIT_MS);
    return () => clearTimeout(timer);
  }, [awaitingPlacedYou, setRestDue]);
  const { user, myHandle, failed, retry, retrying } = useRoomUser(dropId, live, {
    api,
    session,
    readRest,
    hereOnly: true,
  });
  // The socket's `you` owns the balance here (useRoomUser): read with REST's fallback, or for phase 2's top-up (its
  // `topupRoomSantim`); never on a return (F57). Its balance counts only once read on this page (F57's read here).
  const walletHereStale = useStaleUntilReadHere(WALLET_STALE_MS);
  const wallet = useQuery({
    ...walletQuery(api),
    enabled: signedIn && (readRest || flags.topup),
    staleTime: walletHereStale,
    ...SOCKET_OWNED_READ,
    refetchOnMount: true, // phase 2's top-up needs this page's `topupRoomSantim` (a `you` doesn't carry it)
  });
  const walletHere = wallet.isFetchedAfterMount && wallet.isSuccess ? wallet.data : undefined;
  const resync = useLiveResync(dropId);
  /** 0:00 for this render's snapshot (the shared ticker): its own deadline, never an earlier one's. */
  const clockAtZero = useClockAtZero(live);
  /** The deadline a tap found passed (B9): a reset since (a bid accepted just before) reopens the room (L1). */
  const [tapEndedFor, setTapEndedFor] = useState<string | null>(null);
  const [topupFor, setTopupFor] = useState<number | null>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const closeTopup = useCallback(() => setTopupFor(null), []);
  const topupFocus = useCallback(
    () => barRef.current?.querySelector<HTMLElement>("button[data-state]"),
    [],
  );
  const settling =
    bidding.settling !== null && (user === null || user.bidsUsed < bidding.settling.bidNumber);
  const over =
    clockAtZero ||
    (tapEndedFor !== null && tapEndedFor === snapshot.deadlineAt) ||
    bidding.last?.answer.kind === "tooLate" ||
    !RUNNING.has(snapshot.status);
  const connection = shownConnection(live);
  const state = roomState({
    status: snapshot.status,
    connection,
    remainingMs: over ? 0 : null,
    isRegisteredOnSocket: snapshot.isRegistered,
    leaderHandle: snapshot.leaderHandle,
    ladderSantim: snapshot.ladderSantim,
    maxSpendSantim: snapshot.maxSpendSantim,
    maxBids: live.maxBids,
    phaseIndex: live.phase?.index ?? null,
    phaseCount: snapshot.phases.length,
    user,
    myHandle,
    youAhead: user?.source === "you" && live.you !== null && live.you.seq > snapshot.seq,
    sending: bidding.pending || settling,
    checking: bidding.checking,
    topupRoomSantim:
      walletHere && Number.isSafeInteger(walletHere.topupRoomSantim)
        ? walletHere.topupRoomSantim
        : null,
    topup: flags.topup,
    saferPlay: flags.saferPlay,
  });
  useBidToasts(bidding.toast);
  useOutbidWhileAway(state.kind === "player" ? state.tone : null, live, resync);
  // "You're leading" is read on becoming the leader: a spell with no answer (tone null: stale, syncing) keeps the line,
  // so it isn't read again on recovery while still leading (review L2). Adjusted during render, React's way.
  const toneKind = state.kind === "player" ? (state.tone?.kind ?? null) : null;
  const [leadingSaid, setLeadingSaid] = useState(toneKind === "leading");
  if (toneKind !== null && (toneKind === "leading") !== leadingSaid)
    setLeadingSaid(toneKind === "leading");

  /** The clock on a fresh `Date.now()`, not the last tick (F03b note, Q7): at 0:00 nothing is sent (B9). */
  const { remainingMs: leftAt } = live;
  const { deadlineAt } = snapshot;
  const atZero = useCallback(() => {
    const left = leftAt(Date.now());
    if (left === null || left > 0) return false;
    setTapEndedFor(deadlineAt);
    return true;
  }, [leftAt, deadlineAt]);
  const onBid = (button: Biddable) => {
    if (atZero()) return;
    bidding.bid({ expectedBidNumber: button.bidNumber });
  };

  const leading = isLeading(user, snapshot.leaderHandle, myHandle);
  const newest = [...snapshot.recentBids].sort((a, b) => b.seq - a.seq)[0] ?? null;
  const leader =
    snapshot.leaderHandle !== null && snapshot.bidCount > 0
      ? {
          handle: snapshot.leaderHandle,
          // The snapshot's own `leaderPhoneMask` (only if the leader opted in; drop-state keeps it on each bid). A server
          // that leaves the field out: the newest row's, when it is the leader's.
          phoneMask:
            snapshot.leaderPhoneMask !== undefined
              ? snapshot.leaderPhoneMask
              : newest && newest.handle === snapshot.leaderHandle
                ? (newest.phoneMask ?? null)
                : null,
          you: leading,
        }
      : null;
  const player = state.kind === "player" ? state : null;
  const balance = user?.balanceSantim ?? walletHere?.balanceSantim ?? null;
  const low = player?.button.state === "demoLow" || player?.button.state === "topup";
  const phaseIndex = live.phase?.index ?? snapshot.phaseIndex;
  const phaseKind = phaseKindOf(snapshot, phaseIndex, product?.phases ?? null);
  // Outbid and a Final or Last call phase, felt and heard while Me's "Sound effects" is on (F28 AC8, F28b).
  const sound = useDevicePrefs((prefs) => prefs.sound);
  useRoomFeedback({
    phaseKind,
    phaseIndex,
    leading,
    otherLeads:
      snapshot.leaderHandle !== null && myHandle !== null && snapshot.leaderHandle !== myHandle,
    sound,
    who: myHandle,
  });
  const resetS = live.phase?.resetS ?? snapshot.resetS;
  const off = connection !== "live";
  const prize = product?.product.referencePriceSantim ?? null;
  const detailsHref = dropHref("/drop", { id: dropId, code: product?.code ?? null });

  return (
    // A tap in the room lets its tones play, while Me's "Sound effects" is on: a WebView starts audio only inside a
    // gesture, which a touch's pointerdown isn't (click and pointerup are; review Q2). Not testable in jsdom.
    <main
      className="mx-auto flex h-dvh max-w-md flex-col bg-paper"
      onClickCapture={sound ? unlockSound : undefined}
      onPointerUpCapture={sound ? unlockSound : undefined}
    >
      {/* The bar's wallet chip and the prize go through the kit, which throws on input it refuses: that part alone, the
          bar's Back kept (F12c Q1). */}
      <RoomBar
        registeredCount={snapshot.registeredCount}
        balanceSantim={balance}
        low={low}
        topup={flags.topup}
        focusTitle={backFromBreak}
      />
      <RoomNotices dropId={dropId} live={live} over={over} dropPhases={product?.phases ?? null} />
      {/* Becoming outbid, read at once (A3): an always-mounted region, so it is read whatever came first. */}
      <p className="sr-only" aria-live="assertive">
        {player?.tone?.kind === "outbid"
          ? t("outbid", { handle: snapshot.leaderHandle ?? "" })
          : ""}
      </p>
      {/* Becoming the leader, read politely once (06-acceptance §8; F36): only when both server answers agree. */}
      <p className="sr-only" aria-live="polite" data-leading-announcement>
        {leadingSaid ? t("leading") : ""}
      </p>
      {/* Rows aren't focusable: the scroll area itself takes focus so a keyboard can scroll it (axe). It holds the
          prize, the leader and the bid feed, whose own section is "Latest bids": named as the room, so the two
          landmarks differ (axe's landmark-unique, on every page since F36). */}
      <div
        role="region"
        aria-label={t("roomTitle")}
        tabIndex={0}
        className={`flex min-h-0 flex-1 flex-col gap-s-4 overflow-y-auto px-page-x pt-s-4 pb-s-4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-indigo ${off ? "grayscale" : ""}`}
      >
        {product ? (
          prize !== null ? (
            <RoomBoundary fallback={null}>
              <PrizeCard
                name={product.product.name}
                imageUrl={product.product.imageMedium ?? product.product.image}
                prizeSantim={prize}
                code={product.code ?? undefined}
                detailsHref={detailsHref ?? undefined}
                Link={ShellLink}
              />
            </RoomBoundary>
          ) : (
            <p className="rounded-lg bg-white p-s-5 text-body-l font-bold text-text">
              {product.product.name}
            </p>
          )
        ) : null}
        <RoomBoundary>
          <LeaderBlock leader={leader} bidCount={snapshot.bidCount} tone={player?.tone ?? null} />
        </RoomBoundary>
        <RoomBoundary>
          <BidFeed
            rows={snapshot.recentBids}
            myHandle={myHandle}
            serverOffsetMs={serverOffsetMs}
            logHref={dropHref("/drop/bids", { id: dropId, code: product?.code ?? null })}
          />
        </RoomBoundary>
      </div>
      <div ref={barRef}>
        <RoomBoundary>
          {
            <ClockedBar
              live={live}
              over={over}
              phaseKind={phaseKind}
              resetS={resetS}
              stale={off}
              paused={snapshot.status === "PAUSED"}
              button={player?.button ?? { state: "syncing" }}
              hint={player?.hint ?? null}
              spend={player?.spend ?? null}
              today={player?.today ?? null}
              onBid={onBid}
              limitsLink={player?.limitsLink ?? false}
              failed={
                player && player.button.state === "syncing" && failed
                  ? { retry, busy: retrying }
                  : null
              }
              {...(flags.topup ? { onTopup: setTopupFor } : {})}
            />
          }
        </RoomBoundary>
      </div>
      {flags.topup && signedIn && topupFor !== null ? (
        <Suspense fallback={null}>
          <TopupSheet
            open
            onClose={closeTopup}
            neededSantim={topupFor}
            signedIn={signedIn}
            onPaid={resync}
            finalPhase={isFinalPhase(live.phase?.index ?? null, snapshot.phases.length)}
            returnFocus={topupFocus}
            deps={{ api, session, ...topup }}
          />
        </Suspense>
      ) : null}
    </main>
  );
});

/** The bid bar with its clock: the tick re-renders this, not the room. */
function ClockedBar({
  live,
  over,
  ...bar
}: { live: LiveDrop; over: boolean } & Omit<Parameters<typeof BidBar>[0], "remainingMs">) {
  const remainingMs = useRoomClock(live, over);
  return <BidBar remainingMs={remainingMs} {...bar} />;
}

/**
 * The banners under the app bar, in a region that is always mounted so each is read once when it appears (F03a A3):
 * "Reconnecting… your bids are safe", the drop paused, "Drop ended · result coming", and the `phase.soon` banner
 * before FINAL and LAST (keyed per announcement).
 */
function RoomNotices({
  dropId,
  live,
  over,
  dropPhases,
}: {
  dropId: string;
  live: LiveDrop;
  over: boolean;
  dropPhases: Schemas["DropDetail"]["phases"] | null;
}) {
  const t = useT("live");
  const snapshot = live.snapshot!;
  const reconnecting =
    live.stopped === null && (live.connection === "stale" || live.connection === "offline");
  const soon = live.phaseSoon;
  const serverOffsetMs = live.serverOffsetMs;
  /** The `phase.soon` banner: in the live region the first time this app shows it, else just after it (seen, not read). */
  const phaseBanner = (where: "live" | "quiet") =>
    soon && !over && serverOffsetMs !== null ? (
      <RoomBoundary key={`${soon.index}@${soon.at}`} fallback={null}>
        <ReadOnce announcement={`${dropId}:${soon.index}@${soon.at}`} where={where}>
          <PhaseBanner
            soon={soon}
            nextKind={phaseKindOf(snapshot, soon.index, dropPhases)}
            serverOffsetMs={serverOffsetMs}
          />
        </ReadOnce>
      </RoomBoundary>
    ) : null;
  return (
    <>
      <div role="status" aria-live="polite" className="shrink-0">
        {reconnecting ? <Banner tone="offline" text={t("offBanner")} /> : null}
        {!reconnecting && snapshot.status === "PAUSED" ? (
          <Banner tone="info" text={t("pausedStatus")} />
        ) : null}
        {!reconnecting && over ? <Banner tone="info" text={t("endedStatus")} /> : null}
        {phaseBanner("live")}
      </div>
      <div className="shrink-0">{phaseBanner("quiet")}</div>
    </>
  );
}

/**
 * The `phase.soon` announcements already shown, per app (its QueryClient: one per page, a new one per test). The
 * announcement stays in the live view until its phase, so a room that mounts again within the minute would read it
 * again (backlog F28a L4).
 */
const readAnnouncements = new WeakMap<QueryClient, Set<string>>();

/**
 * Its children where `announcement` goes on this mount: `live` (the room's live region) the first time this app shows
 * it, `quiet` (outside it: seen, not read again) on a later mount (review S1). Both decide in the same render, before
 * either marks it read.
 */
function ReadOnce({
  announcement,
  where,
  children,
}: {
  announcement: string;
  where: "live" | "quiet";
  children: ReactNode;
}) {
  const client = useQueryClient();
  const [first] = useState(() => !readAnnouncements.get(client)?.has(announcement));
  useEffect(() => {
    const read = readAnnouncements.get(client) ?? new Set<string>();
    read.add(announcement);
    readAnnouncements.set(client, read);
  }, [client, announcement]);
  return (where === "live") === first ? children : null;
}

/**
 * G6 after `ON_BREAK` (its `breakUntil`) or `EXCLUDED` (`/me.excludedUntil`, refetched after the answer), counted down
 * on the server's clock. When it ends, the room again.
 */
function RoomBreak({
  last,
  serverOffsetMs,
  api,
  session,
  onEnded,
}: {
  last: LastBid;
  serverOffsetMs: number;
  onEnded: () => void;
} & Pick<Deps, "api" | "session">) {
  const router = useRouter();
  const { signedIn } = useSettledSession(session);
  const me = useQuery({ ...meQuery(api), enabled: signedIn });
  const { answer } = last;
  const breakUntil =
    answer.kind === "onBreak"
      ? (answer.breakUntil ?? me.data?.breakUntil ?? null)
      : (me.data?.excludedUntil ?? null);
  return (
    <RoomShell>
      <States
        state="onBreak"
        breakUntil={breakUntil}
        excluded={answer.kind !== "onBreak"}
        serverOffsetMs={serverOffsetMs}
        onLimits={() => router.push("/me/limits/")}
        onEnded={onEnded}
        focusTitle
      />
    </RoomShell>
  );
}

function RoomNoSession({ session }: { session: Session }) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  return (
    <RoomShell>
      <GenericError
        body={t("session.errorBody")}
        busy={busy}
        onRetry={() => {
          setBusy(true);
          void session.retry().finally(() => setBusy(false));
        }}
      />
    </RoomShell>
  );
}

/** The loading state (G1) with the room's heading: the exported HTML, and while the socket brings the snapshot. */
function RoomLoading() {
  return (
    <RoomShell>
      <States state="loading" count={1} />
    </RoomShell>
  );
}

/** The lobby with no way to settle it (F12a): the socket kept answering it while REST says joined, or REST's read failed. */
function RoomStuck({ onRetry, busy = false }: { onRetry: () => void; busy?: boolean }) {
  return (
    <RoomShell>
      <GenericError busy={busy} focusTitle onRetry={onRetry} />
    </RoomShell>
  );
}

/** G3: no snapshot and no network. The socket retries by itself; "Try again" reloads only when online (Q3). */
function RoomOffline() {
  const { waiting, retry } = useRetryWhenOnline();
  return (
    <RoomShell>
      <States state="offline" retryBusy={waiting} onRetry={retry} />
    </RoomShell>
  );
}

/** 4409: this connection was replaced; the contract says not to reconnect by itself. "Try again" is the user's tap. */
function RoomReplaced() {
  const { waiting, retry } = useRetryWhenOnline(reloadPage);
  return (
    <RoomShell>
      <GenericError busy={waiting} focusTitle onRetry={retry} />
    </RoomShell>
  );
}

/** `focusTitle`: it replaced the loading screen after the socket's NOT_FOUND, so its title takes focus (A2). */
function RoomNotFound({ focusTitle = false }: { focusTitle?: boolean }) {
  const t = useT();
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    if (focusTitle) heading.current?.focus({ preventScroll: true });
  }, [focusTitle]);
  return (
    <RoomShell>
      <section className="flex flex-col items-center gap-s-7 py-s-9 text-center">
        <h2
          ref={heading}
          tabIndex={focusTitle ? -1 : undefined}
          className="text-h3 text-text outline-none"
        >
          {t("detail.notFound")}
        </h2>
        <Link
          href="/drops/"
          prefetch={false}
          className="flex min-h-12 items-center justify-center text-body-l font-bold text-link underline"
        >
          {t("states.nextDrops")}
        </Link>
      </section>
    </RoomShell>
  );
}

function RoomShell({ children }: { children: ReactNode }) {
  const t = useT();
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col bg-paper px-page-x pb-s-7">
      <header className="flex min-h-14 items-center">
        <BackLink
          href="/me/drops/"
          aria-label={t("common.back")}
          className="-ml-s-3 flex size-12 items-center justify-center rounded-pill text-text focus-ring"
        >
          <ChevronLeftIcon className="size-6" />
        </BackLink>
      </header>
      <h1 className="sr-only">{t("live.roomTitle")}</h1>
      {children}
    </main>
  );
}
