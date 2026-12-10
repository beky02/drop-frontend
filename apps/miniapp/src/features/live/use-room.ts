"use client";

// The live room's decisions in one place (F106: moved verbatim out of room-screen's `Room`), for both layouts: the phone
// room (room-screen) and the desktop room (desktop/, from 1024 px) draw the model this returns and decide nothing of
// their own. Every state from the server: the snapshot and `you` from `useLiveDrop`, the REST user state only while
// there is no `you` (F06 plan D1, F75 D4); the bid locks until its 201/409 (use-bid, O26). Side effects (toasts, the
// outbid-while-away read, the leading announcement, the sounds) run here once, whatever the layout.
import { WALLET_STALE_MS, walletQuery, type ApiClient, type Schemas } from "@drop/api";
import { useFormatEtb, useFormatNumber, useT } from "@drop/i18n";
import {
  useLiveDrop,
  useLiveResync,
  type Connection,
  type LiveDrop,
  type Snapshot,
} from "@drop/live";
import { noBreak, useNow, useNowSelect } from "@drop/ui";
import type { PhaseKind } from "@drop/ui/kit";
import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useState } from "react";
import { useConfig } from "../../config/use-config";
import { SOCKET_OWNED_READ, YOU_WAIT_MS } from "../../lib/live";
import { dropHref } from "../../lib/links";
import type { Session } from "../../lib/session";
import { useStaleUntilReadHere } from "../../lib/use-read-here";
import { useSettledSession } from "../../lib/use-settled-session";
import { useDevicePrefs } from "../../state/device-prefs";
import { useToasts } from "../../state/toasts";
import { lateSeconds } from "./bid-answer";
import type { Leader } from "./components/leader-block";
import { phaseKindOf } from "./components/phase-line";
import { useRoomFeedback } from "./room-feedback";
import { isLeading, roomState, type RoomButton, type RoomState } from "./room-state";
import { useBid, type LastBid } from "./use-bid";
import { useOutbidWhileAway } from "./use-outbid-away";
import { useRestDue } from "./use-rest-due";
import { useRoomUser } from "./use-room-user";
import type { UserState } from "./user-state";

const RUNNING = new Set<Snapshot["status"]>(["LIVE", "PAUSED"]);

export type Biddable = Extract<RoomButton, { state: "ready" | "back" }>;
export type Player = Extract<RoomState, { kind: "player" }>;

/**
 * The connection as the room shows it. Once the socket stopped following the drop (4409, NOT_FOUND) it says nothing
 * more about it, however long the bid's hold keeps the room up: dimmed, locked and never "you're leading" (F06f L1).
 */
export function shownConnection(live: LiveDrop): Connection {
  return live.stopped === null ? live.connection : "stale";
}

/** The time left on the shared ticker (core-ts through the live view, with the server's offset). */
export function useRoomClock(live: LiveDrop, over: boolean): number | null {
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

/**
 * The answers whose toast was pushed. The bid's mutation outlives the room (its cache, the page's life), so the mark
 * does too: a remount (Back and forward, G6, a hand-over) never pushes an answer again
 * (review M1/Q1/L2).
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

/** What both layouts draw: the server's state as the room decided it, and the room's two actions. */
export interface RoomModel {
  dropId: string;
  live: LiveDrop;
  snapshot: Snapshot;
  serverOffsetMs: number;
  product: Schemas["DropDetail"] | null;
  /** `/config`'s `flags.topup` (phase 2's room top-up). */
  topup: boolean;
  signedIn: boolean;
  /** The bar's and the action column's state; null for a spectator (an ended drop's snapshot). */
  player: Player | null;
  /** The user's own state in this drop (the socket's `you`, else REST); null until either answers. */
  user: UserState | null;
  myHandle: string | null;
  /** Who leads (null before the first bid). */
  leader: Leader | null;
  /**
   * "You're leading" may be said: the room's own leading tone (both server answers agree, the socket live, the drop
   * running). A stale, stopped, paused or ended room keeps `leader.you` from the last `you` but never says it (F06f L1).
   */
  leadingShown: boolean;
  /** The user's balance (their `you`, else `GET /wallet` read here); null until either answers. */
  balance: number | null;
  /** The balance can't pay the next fee (the wallet chip's amber). */
  low: boolean;
  phaseKind: PhaseKind | null;
  phaseIndex: number | null;
  /** What each bid puts the clock back to now, in seconds (null before the drop runs). */
  resetS: number | null;
  /** The clock isn't live (reconnecting, the socket stopped): shown dimmed and greyed. */
  off: boolean;
  /** The drop is over for this room (0:00, a tap that found it ended, too late, an ended status). */
  over: boolean;
  /** The prize's worth (`referencePriceSantim`); null when the drop's read hasn't answered or has none. */
  prize: number | null;
  /** The drop page (Detail), or null when it can't be linked. */
  detailsHref: string | null;
  /** The bid log page, or null when the drop can't be linked. */
  logHref: string | null;
  /** Me's "Sound effects": a tap in the room unlocks the tones. */
  sound: boolean;
  /** "You're leading" for the polite announcement. */
  leadingSaid: boolean;
  /** The user's own state couldn't be read (no `you`): Try again in place of the button. */
  failed: { retry: () => void; busy: boolean } | null;
  onBid: (button: Biddable) => void;
  /** Phase 2: the top-up the button asked for (its amount), the sheet's open state. */
  topupFor: number | null;
  setTopupFor: (amountSantim: number | null) => void;
}

export function useRoom({
  dropId,
  api,
  session,
  product,
}: {
  dropId: string;
  api: ApiClient;
  session: Session;
  product: Schemas["DropDetail"] | null;
}): RoomModel {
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
  const code = product?.code ?? null;

  return {
    dropId,
    live,
    snapshot,
    serverOffsetMs,
    product,
    topup: flags.topup,
    signedIn,
    player,
    user,
    myHandle,
    leader,
    leadingShown: player?.tone?.kind === "leading",
    balance,
    low,
    phaseKind,
    phaseIndex,
    resetS,
    off: connection !== "live",
    over,
    prize: product?.product.referencePriceSantim ?? null,
    detailsHref: dropHref("/drop", { id: dropId, code }),
    logHref: dropHref("/drop/bids", { id: dropId, code }),
    sound,
    leadingSaid,
    failed:
      player && player.button.state === "syncing" && failed ? { retry, busy: retrying } : null,
    onBid,
    topupFor,
    setTopupFor,
  };
}
