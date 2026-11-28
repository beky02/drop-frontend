"use client";

import { dropQuery, meQuery, walletQuery, type ApiClient } from "@drop/api";
import { formatCountdown, remainingMs } from "@drop/core-ts";
import { useFormatEtb, useFormatNumber, useT } from "@drop/i18n";
import {
  useLiveDrop,
  useLiveResync,
  type Connection,
  type LiveDrop,
  type Snapshot,
} from "@drop/live";
import {
  AmountChips,
  Banner,
  BidButton,
  ChevronLeftIcon,
  ClockCapsule,
  FeedRow,
  LeaderRow,
  PhaseBadge,
  PhaseBar,
  ProductRow,
  SpendBar,
  States,
  StatusLine,
  TAP_LATCH_MS,
  Toast,
  ToastSlot,
  haptic,
  noBreak,
  useNow,
  type BidButtonProps,
  type ClockCapsuleProps,
} from "@drop/ui";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Suspense,
  memo,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { api as appApi, session as appSession } from "../../lib/api";
import type { Session } from "../../lib/session";
import { useSettledSession } from "../../lib/use-settled-session";
import { useV1DropId } from "../../lib/use-drop-id";
import { GenericError } from "../../components/generic-error";
import { reloadPage } from "../../lib/reload";
import { TopupSheet } from "../topup/topup-sheet";
import type { TopupFlowDeps } from "../topup/use-topup-flow";
import { lateSeconds } from "./bid-answer";
import { bidPrompts as appBidPrompts, bidStep, type BidPrompts } from "./bid-prompts";
import { BidSheet } from "./bid-sheet";
import { RoomBoundary } from "./room-boundary";
import { isFinalPhase, isLeading, roomState, type RoomButton, type RoomHint } from "./room-state";
import { useBid, useBidRoom, type LastBid } from "./use-bid";
import { useRoomUser } from "./use-room-user";

export interface LiveRoomDeps {
  api?: ApiClient;
  session?: Session;
  /** C1 once per user and drop (F06b B13): this tab's sessionStorage. */
  prompts?: BidPrompts;
  /** C9a's top-up sheet (F06c): the bridge, the kept-order store and the polling; the app's own by default. */
  topup?: Omit<TopupFlowDeps, "api" | "session">;
}
type Deps = Required<Omit<LiveRoomDeps, "topup">> & Pick<LiveRoomDeps, "topup">;

/** The contract's `DropId` is a UUID: anything else is not followed (the server would answer NOT_FOUND). */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const RUNNING = new Set<Snapshot["status"]>(["LIVE", "PAUSED"]);
const PHASE_KEYS = ["phases.0", "phases.1", "phases.2", "phases.3"] as const;
/** How many of the snapshot's recent bids the room lists (design-spec §5). */
const FEED_ROWS = 5;

/**
 * `/drop/live?id=` (static export: the id is a query param, read with `useSearchParams` inside `<Suspense>`). The
 * exported HTML shows the room's loading state with its heading until the script runs.
 */
export function LiveRoute(deps: LiveRoomDeps) {
  return (
    <Suspense fallback={<RoomLoading />}>
      <LiveFromUrl {...deps} />
    </Suspense>
  );
}

function LiveFromUrl(deps: LiveRoomDeps) {
  // F21c's one reader of the drop in the URL (F23a): "" is a drop that isn't available (a `?code=` until F25).
  const id = useV1DropId();
  // Another drop is another room: nothing of this one's state carries over.
  return <LiveRoomScreen key={id ?? ""} dropId={id} {...deps} />;
}

/**
 * C1–C11 (design-spec §5): every state from the server — the snapshot and `you` from `useLiveDrop`, the REST fallback
 * while there is no `you` (F06 plan D1). Nothing here comes from a tap; F06b adds the bid.
 */
export function LiveRoomScreen({
  dropId,
  api = appApi,
  session = appSession,
  prompts = appBidPrompts,
  topup,
}: { dropId: string | null } & LiveRoomDeps) {
  if (dropId === null || !UUID.test(dropId)) return <RoomNotFound />;
  return <RoomGate dropId={dropId} api={api} session={session} prompts={prompts} topup={topup} />;
}

/**
 * The connection as the room shows it. Once the socket stopped following the drop (4409, NOT_FOUND) it says nothing
 * more about it, however long the bid's hold keeps the room up: dimmed, locked and never "you're leading" (F06f
 * review L1), whatever the client's own reading.
 */
function shownConnection(live: LiveDrop): Connection {
  return live.stopped === null ? live.connection : "stale";
}

/** Where the room sends the user once the drop isn't one to play here (plan D5). */
function leaveFor(drop: Pick<LiveDrop, "status" | "end">, dropId: string): string | null {
  const end = drop.end?.type;
  if (end === "closed" || end === "cancelled") return `/drop/result/?id=${dropId}`;
  if (end === "postponed") return `/drop/?id=${dropId}`;
  switch (drop.status) {
    case "CLOSED":
    case "AWARDED":
    case "NO_WINNER":
    case "CANCELLED":
      return `/drop/result/?id=${dropId}`;
    case "POSTPONED":
      return `/drop/?id=${dropId}`;
    case "SCHEDULED":
      return `/drop/wait/?id=${dropId}`;
    default:
      return null;
  }
}

/**
 * Reads only what decides which screen shows (loading, offline, the room, a way out). It re-renders on every message,
 * but the room below it is memoised on the drop id: the header, the feed and the bar each read the socket themselves
 * (plan D9). The way out waits while a bid of this user is in flight or its toast shows (F06b B8): C8's "Too late."
 * is seen before the result.
 */
function RoomGate({ dropId, ...deps }: { dropId: string } & Deps) {
  // REST's word on the drop: SCHEDULED and not registered → the socket gives that `sub` lifecycle messages only and
  // no snapshot (0.13.0), so the client arms no snapshot wait for it (F23 S2), and the way out reads REST's status.
  const { settled, signedIn } = useSettledSession(deps.session);
  const drop = useQuery({ ...dropQuery(deps.api, dropId, signedIn), enabled: settled });
  const lifecycleOnly = drop.data?.status === "SCHEDULED" && drop.data.isRegistered !== true;
  const live = useLiveDrop(dropId, { lifecycleOnly });
  const router = useRouter();
  const { hold, onBreak } = useBidRoom(dropId, deps);
  // The G6 whose countdown ended: the room again (a remount shows G6 again only while the break lasts).
  const [breakOver, setBreakOver] = useState<number | null>(null);
  const status = live.status ?? (lifecycleOnly ? "SCHEDULED" : null);
  const leave = hold ? null : leaveFor({ status, end: live.end }, dropId);
  useEffect(() => {
    if (leave) router.replace(leave);
  }, [leave, router]);

  if (leave) return <RoomLoading />;
  // No session: no ticket (0.13.0: no spectators). Signing in again is the way back (F23 Q2).
  if (live.stopped === "noSession") return <RoomNoSession session={deps.session} />;
  // Not joined: the lobby, from the server's `lobby` (B21) or, before B21, from a snapshot that says not registered
  // (CLAUDE.md rule 11: no watching without paying; the feed and the leader aren't shown).
  const shown = live.snapshot !== null && live.serverOffsetMs !== null;
  // The socket's own answers (contract 0.6.0, F05g): no such drop, or this connection was replaced (4409). Like the
  // way out, they wait for the bid's answer and its toast when the room is there to show them (F05g L2). Before the
  // lobby: a non-player's socket can be refused or replaced too (F23a review Q1).
  const stopped = hold && shown ? null : live.stopped;
  if (stopped === "notFound") return <RoomNotFound focusTitle />;
  if (stopped === "replaced") return <RoomReplaced />;
  // Not joined (the lobby), unless a bid of the user is in flight or its toast shows: the room stays for its answer
  // (F23a review L1).
  if (
    !hold &&
    live.serverOffsetMs !== null &&
    (live.mode === "lobby" || live.snapshot?.isRegistered === false)
  ) {
    return <RoomLobby live={live} dropId={dropId} />;
  }
  if (!shown) {
    // G3 only when nothing was ever shown: once there is a snapshot, a lost socket is C10 in the room.
    if (live.connection === "offline") return <RoomOffline />;
    return <RoomLoading />;
  }
  // The server said the user is on a break (or self-excluded): G6 in place of the room (design-spec §6, B12).
  if (onBreak && onBreak.answeredAt !== breakOver) {
    return (
      <RoomBreak
        dropId={dropId}
        last={onBreak}
        serverOffsetMs={live.serverOffsetMs}
        api={deps.api}
        session={deps.session}
        onEnded={() => setBreakOver(onBreak.answeredAt)}
      />
    );
  }
  return <Room dropId={dropId} {...deps} backFromBreak={breakOver !== null} />;
}

const Room = memo(function Room({
  dropId,
  api,
  session,
  prompts,
  topup,
  backFromBreak,
}: { dropId: string; backFromBreak: boolean } & Deps) {
  const t = useT("live");
  // The bar's "over" (0:00 on the tick or at a tap, or the server's TOO_LATE): the header says Ended with it (D4).
  const [barOver, setBarOver] = useState(false);
  return (
    <main className="mx-auto flex h-dvh max-w-md flex-col bg-paper">
      <RoomHeader dropId={dropId} focusTitle={backFromBreak} barOver={barOver} />
      <RoomNotices dropId={dropId} />
      {/* Rows aren't focusable: the scroll area itself takes focus so a keyboard can scroll it (axe). */}
      <div
        role="region"
        aria-label={t("feedTitle")}
        tabIndex={0}
        className="min-h-0 flex-1 overflow-y-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-indigo"
      >
        <RoomBoundary>
          <RoomFeed dropId={dropId} api={api} session={session} />
        </RoomBoundary>
      </div>
      <RoomBoundary>
        <RoomBar
          dropId={dropId}
          api={api}
          session={session}
          prompts={prompts}
          topup={topup}
          onOver={setBarOver}
        />
      </RoomBoundary>
    </main>
  );
});

/**
 * G6 after `ON_BREAK` (its `breakUntil`) or `EXCLUDED` (`/me.excludedUntil`, refetched after the answer), counted down
 * on the server's clock. When it ends, the room again.
 */
function RoomBreak({
  dropId,
  last,
  serverOffsetMs,
  api,
  session,
  onEnded,
}: {
  dropId: string;
  last: LastBid;
  serverOffsetMs: number;
  onEnded: () => void;
} & Pick<Deps, "api" | "session">) {
  const t = useT();
  const router = useRouter();
  const { signedIn } = useSettledSession(session);
  const me = useQuery({ ...meQuery(api), enabled: signedIn });
  const { answer } = last;
  const breakUntil =
    answer.kind === "onBreak"
      ? (answer.breakUntil ?? me.data?.breakUntil ?? null)
      : (me.data?.excludedUntil ?? null);
  return (
    <RoomShell dropId={dropId}>
      <h1 className="sr-only">{t("live.roomTitle")}</h1>
      {/* It replaced the room and the button that had focus: its title takes focus, so the refusal is read (A1). */}
      <States
        state="onBreak"
        breakUntil={breakUntil}
        excluded={answer.kind !== "onBreak"}
        serverOffsetMs={serverOffsetMs}
        onLimits={() => router.push("/settings/limits/")}
        onEnded={onEnded}
        focusTitle
      />
    </RoomShell>
  );
}

/**
 * The app bar (52 px): back to the drop, "Live drop" with the phase badge beside it, and under both "Live · 1,284
 * joined" with the red dot, across the bar's width so Amharic stays on one line at 360 px (F06b D4). Once the drop is
 * over (as the bar's clock: `barOver`, or a status that isn't running), "Ended · 1,284 joined" with a grey dot, and no
 * badge.
 */
function RoomHeader({
  dropId,
  focusTitle,
  barOver,
}: {
  dropId: string;
  focusTitle: boolean;
  barOver: boolean;
}) {
  const t = useT();
  const live = useLiveDrop(dropId);
  const snapshot = live.snapshot!;
  const count = useFormatNumber()(snapshot.registeredCount);
  const over = isOver(snapshot, barOver);
  // Back from G6, which had focus: the room's title takes it, never the page (a11y A5).
  const title = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    if (focusTitle) title.current?.focus({ preventScroll: true });
  }, [focusTitle]);
  return (
    <header className="grid min-h-13 shrink-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2 px-4 pt-1">
      <div className="row-span-2">
        <BackLink dropId={dropId} />
      </div>
      <h1
        ref={title}
        tabIndex={focusTitle ? -1 : undefined}
        className="col-start-2 text-body font-bold text-indigo outline-none"
      >
        {t("live.roomTitle")}
      </h1>
      {live.phase && !over ? (
        <div className="col-start-3 row-start-1">
          <RoomBoundary fallback={null}>
            <PhaseBadge phaseIndex={live.phase.index} resetS={live.phase.resetS} />
          </RoomBoundary>
        </div>
      ) : null}
      <p className="col-span-2 col-start-2 text-small text-v1-secondary">
        {/* Inline, so a wrapped line (a long count) flows under the dot instead of centring it. */}
        <span
          aria-hidden="true"
          className={`mr-1.5 inline-block size-2 rounded-full align-middle ${over ? "bg-offline" : "bg-phase-4"}`}
        />
        {over ? t("live.endedSub", { count }) : t("live.liveSub", { count })}
      </p>
    </header>
  );
}

function BackLink({ dropId }: { dropId: string | null }) {
  const t = useT();
  return (
    <Link
      href={dropId ? `/drop/?id=${dropId}` : "/?tab=live"}
      prefetch={false}
      aria-label={t("common.back")}
      className="-ml-3 flex size-12 shrink-0 items-center justify-center rounded-full text-indigo focus-visible:outline-2 focus-visible:outline-indigo"
    >
      <ChevronLeftIcon className="size-6" />
    </Link>
  );
}

/**
 * The banners under the app bar. "Reconnecting…" sits in a region that is always mounted, so it is read when it
 * appears (F03a review A3); the phase banner is its own alert, one per announcement (keyed), for 3 s (L4).
 */
function RoomNotices({ dropId }: { dropId: string }) {
  const live = useLiveDrop(dropId);
  // Not once the socket stopped: nothing reconnects (F06f review A1), and the stopped screen follows the bid's toast.
  const off =
    live.stopped === null && (live.connection === "stale" || live.connection === "offline");
  const soon = live.phaseSoon;
  const soonKey = soon ? `${soon.index}@${soon.at}` : null;
  const [doneKey, setDoneKey] = useState<string | null>(null);
  return (
    <div className="shrink-0 px-4">
      {/* Never hidden while empty: a region out of the accessibility tree isn't read when its text comes (S1). */}
      <ToastSlot>{off ? <Banner variant="reconnecting" /> : null}</ToastSlot>
      {soon && soonKey !== doneKey && soon.index < PHASE_KEYS.length ? (
        // A malformed announcement (no validator in a live build) loses the banner, not the room (Q2).
        <RoomBoundary key={soonKey} fallback={null}>
          <PhaseSoonBanner
            index={soon.index}
            at={soon.at}
            resetS={soon.resetS}
            serverOffsetMs={live.serverOffsetMs!}
            onTimeout={() => setDoneKey(soonKey)}
          />
        </RoomBoundary>
      ) : null}
    </div>
  );
}

/** C6: "Final phase in 1:00. The clock drops to 0:30." — the time to the phase on the server's clock (plan D6). */
function PhaseSoonBanner({
  index,
  at,
  resetS,
  serverOffsetMs,
  onTimeout,
}: {
  index: number;
  at: string;
  resetS: number;
  serverOffsetMs: number;
  onTimeout: () => void;
}) {
  const t = useT("live");
  const names = useT("detail");
  // The time when it appears, on the server's clock. It doesn't tick: an assertive alert is read again on every
  // change, and the phase change is announced once (TDD §9; A2). It shows for 3 s only.
  const [shownAt] = useState(() => Date.now());
  const time = formatCountdown(
    remainingMs({ deadlineMs: Date.parse(at), clientNowMs: shownAt, serverOffsetMs }),
  );
  return (
    <Banner variant="phase" onTimeout={onTimeout}>
      {t("phaseBanner", {
        phase: names(PHASE_KEYS[index]!),
        time,
        reset: formatCountdown(resetS * 1000),
      })}
    </Banner>
  );
}

/** The scroll area: the product, who leads, the last five bids (C10 dims it to 55 %). */
function RoomFeed({ dropId, api, session }: { dropId: string } & Pick<Deps, "api" | "session">) {
  const t = useT();
  const live = useLiveDrop(dropId);
  const snapshot = live.snapshot!;
  const serverOffsetMs = live.serverOffsetMs!;
  const { signedIn, settled } = useSettledSession(session);
  const drop = useQuery({ ...dropQuery(api, dropId, signedIn), enabled: settled });
  const { user, myHandle } = useRoomUser(dropId, live, { api, session });
  const leading = isLeading(user, snapshot.leaderHandle, myHandle);
  const off = shownConnection(live) !== "live";
  const titleId = useId();
  const product = drop.data?.product;
  const registered = user ? user.isRegistered : snapshot.isRegistered;
  return (
    // C10 greys the stale feed out; design-spec §5's 55 % opacity took its text under WCAG contrast (axe), so grey
    // it with a filter instead (report, Deviations).
    <div className={`flex flex-col gap-3 px-4 py-3 ${off ? "grayscale" : ""}`}>
      {product ? (
        <ProductRow
          imageUrl={product.image}
          name={product.name}
          sub={registered && snapshot.entryFeeSantim > 0 ? t("live.prodSub") : t("detail.tag")}
        />
      ) : (
        <div aria-hidden="true" className="min-h-18 rounded-card bg-surface" />
      )}
      {snapshot.leaderHandle !== null && snapshot.bidCount > 0 ? (
        <LeaderRow handle={snapshot.leaderHandle} bidCount={snapshot.bidCount} you={leading} />
      ) : null}
      <section aria-labelledby={titleId}>
        <h2 id={titleId} className="px-1 pb-1 text-small font-bold text-v1-secondary">
          {t("live.feedTitle")}
        </h2>
        <ul className="flex flex-col gap-1">
          {snapshot.recentBids.slice(0, FEED_ROWS).map((row) => (
            <FeedRow
              key={row.seq}
              kind="bidder"
              handle={row.handle}
              seq={row.seq}
              at={row.at}
              phoneMask={row.phoneMask ?? null}
              you={myHandle !== null && row.handle === myHandle}
              serverOffsetMs={serverOffsetMs}
            />
          ))}
        </ul>
      </section>
    </div>
  );
}

/** Reports when the clock reaches 0:00 on the shared ticker, so the bar re-renders on that change, not every tick. */
function EndWatch({ live, onChange }: { live: LiveDrop; onChange: (ended: boolean) => void }) {
  const now = useNow(250);
  const left = now === null ? null : live.remainingMs(now);
  const ended = left !== null && left <= 0;
  useEffect(() => onChange(ended), [ended, onChange]);
  return null;
}

/** The drop is over for the room: the bar's 0:00 (`ended`), or a status that isn't running. The clock and the header. */
function isOver(snapshot: Snapshot, ended: boolean): boolean {
  return ended || !RUNNING.has(snapshot.status) || snapshot.deadlineAt === null;
}

function clockOf(live: LiveDrop, ended: boolean): ClockCapsuleProps {
  const snapshot = live.snapshot!;
  const serverOffsetMs = live.serverOffsetMs!;
  const { deadlineAt } = snapshot;
  if (isOver(snapshot, ended) || deadlineAt === null) return { mode: "ended" };
  if (snapshot.status === "PAUSED") {
    // The snapshot's pause time (0.6.0), else the `paused` event's.
    return {
      mode: "paused",
      pausedAt: snapshot.pausedAt ?? live.pause?.serverTime ?? null,
      deadlineAt,
    };
  }
  if (shownConnection(live) !== "live") return { mode: "offline", deadlineAt, serverOffsetMs };
  return { mode: "live", phaseIndex: live.phase?.index ?? 0, deadlineAt, serverOffsetMs };
}

type BiddableButton = Extract<RoomButton, { state: "ready" | "back" }>;

/** The bar re-renders on every live message; the closed sheet doesn't need to (its props are stable). */
const RoomTopupSheet = memo(TopupSheet);

function buttonProps(
  button: RoomButton,
  onBid: (button: BiddableButton) => void,
  onTopup: (amountSantim: number) => void,
): BidButtonProps {
  switch (button.state) {
    case "ready":
    case "back":
      return {
        state: button.state,
        feeSantim: button.feeSantim,
        onBid: () => onBid(button),
      };
    case "topup":
      // The final phase, or a room that can't cover the shortfall: locked, nothing offered (F06c D3).
      return "amountSantim" in button
        ? {
            state: "topup",
            amountSantim: button.amountSantim,
            onTopup: () => onTopup(button.amountSantim),
          }
        : { state: "topup", paused: true };
    default:
      return button;
  }
}

/**
 * C9a's quick top-up chips (F06c D1, D2): each opens the top-up sheet with its amount. The one the button names shows
 * pressed, so the bar names one amount.
 */
function QuickTopup({
  chipsSantim,
  amountSantim,
  onTopup,
  focusAfter,
}: {
  chipsSantim: readonly number[];
  amountSantim: number;
  onTopup: (amountSantim: number) => void;
  /** Where focus goes when the chips go while one has it (the bar's button). */
  focusAfter: () => HTMLElement | null | undefined;
}) {
  const t = useT("live");
  const ref = useRef<HTMLDivElement>(null);
  // Gone with focus on a chip (the final phase, a room too small, a balance that now covers the fee): the bar's
  // button takes it, never the page (review A4). The chips are still in the document when this runs.
  useLayoutEffect(() => {
    const node = ref.current;
    return () => {
      if (node?.contains(document.activeElement)) focusAfter()?.focus({ preventScroll: true });
    };
  }, [focusAfter]);
  return (
    <div ref={ref} className="flex flex-col gap-2">
      {/* The chips' visible label; the group is named by the same words. */}
      <p aria-hidden="true" className="text-small font-bold text-v1-secondary">
        {t("quickTopup")}
      </p>
      <AmountChips
        label={t("quickTopup")}
        amountsSantim={chipsSantim}
        value={amountSantim}
        onChange={onTopup}
      />
    </div>
  );
}

function Hint({ hint }: { hint: RoomHint }) {
  const tTopup = useT("topup");
  const t = useT("live");
  const formatEtb = useFormatEtb();
  const etb = (santim: number) => noBreak(formatEtb(santim));
  let text: string;
  switch (hint.key) {
    case "next":
      text = t("next", { fee: etb(hint.feeSantim), then: etb(hint.thenSantim) });
      break;
    case "nextLast":
      text = t("nextLast", { fee: etb(hint.feeSantim) });
      break;
    case "hintAll":
      text = t("hintAll", { max: etb(hint.maxSpendSantim) });
      break;
    case "topupFull":
      text = tTopup("full");
      break;
    default:
      text = t(hint.key);
  }
  return <p className="text-center text-small text-v1-secondary">{text}</p>;
}

/**
 * Becoming outbid, once: the user led, and now someone else does (plan D2). While the server's two answers disagree
 * (the outbid `you` came before the public `bid`: neither leading nor someone else) the user still counts as having
 * led, so the bid that follows buzzes (A3).
 */
function useOutbidHaptic(leading: boolean, otherLeads: boolean) {
  const led = useRef(leading);
  useEffect(() => {
    if (led.current && otherLeads) haptic("outbid");
    if (leading || otherLeads) led.current = leading;
  }, [leading, otherLeads]);
}

/**
 * The pinned bottom bar (design-spec §5): the toast slot above it, the clock and the phase bar, where the user stands,
 * spend and today, C9a's quick top-up chips, the bid button (one place for every state), its hint and "See my
 * limits". A spectator gets the clock and "Joining closed — watching live", no button.
 */
function RoomBar({
  dropId,
  api,
  session,
  prompts,
  topup,
  onOver,
}: { dropId: string; onOver: (over: boolean) => void } & Deps) {
  const t = useT("live");
  const live = useLiveDrop(dropId);
  const snapshot = live.snapshot!;
  const { user, myHandle, failed, retry, retrying } = useRoomUser(dropId, live, { api, session });
  const { signedIn } = useSettledSession(session);
  // The wallet's room for C9a's chips (F06c D3): the read `useRoomUser` already makes, refetched after each snapshot.
  const wallet = useQuery({ ...walletQuery(api), enabled: signedIn });
  const topupRoom = wallet.data?.topupRoomSantim;
  /** A top-up has no live event: on the server's PAID the socket is asked again for `you` (F06c D4, as B1). */
  const resync = useLiveResync(dropId);
  /** C9a's sheet: the amount a chip or the button opened it with, or null when closed. */
  const [topupFor, setTopupFor] = useState<number | null>(null);
  const barRef = useRef<HTMLElement>(null);
  const closeTopup = useCallback(() => setTopupFor(null), []);
  // The bar's one button keeps its element in every state: focus goes back to it (F07b review A1).
  const topupFocus = useCallback(
    () => barRef.current?.querySelector<HTMLElement>("button[data-state]"),
    [],
  );
  const topupDeps = useMemo(() => ({ api, session, ...topup }), [api, session, topup]);
  const bidding = useBid(dropId, { api, session });
  const [ended, setEnded] = useState(false);
  /** The deadline a tap found passed (B9): a reset since (a bid accepted just before) reopens the room (L1). */
  const [tapEndedFor, setTapEndedFor] = useState<string | null>(null);
  /** C1, the bid's sheet on a first bid (F06b B13): the fee of the tap that opened it, or null when closed. */
  const [c1Fee, setC1Fee] = useState<number | null>(null);
  /**
   * The bid button and C1's buttons share the bottom of the screen, so a double tap's second tap lands on C1's "Got
   * it" that the bar's tap just opened (it would confirm the first bid unread, F06f D3). For as long as a button's own
   * latch (`TAP_LATCH_MS`) after it, both do nothing. A count, not a ref: the taps read it, and a second hush inside
   * the first's time keeps it quiet to the end of its own.
   */
  const [hushes, setHushes] = useState(0);
  const quiet = hushes > 0;
  const hush = () => {
    setHushes((n) => n + 1);
    setTimeout(() => setHushes((n) => n - 1), TAP_LATCH_MS);
  };
  // After a 201, still locked until the user's state counts that bid, at most 3 s (B6).
  const settling =
    bidding.settling !== null && (user === null || user.bidsUsed < bidding.settling.bidNumber);
  // At 0:00 on the shared tick or at the tap, or the server's TOO_LATE says its clock did (B9): the clock and the
  // button both.
  const over =
    ended ||
    (tapEndedFor !== null && tapEndedFor === snapshot.deadlineAt) ||
    bidding.last?.answer.kind === "tooLate";
  // Before paint, so the header and the clock change in the same frame (review L3).
  useLayoutEffect(() => onOver(over), [over, onOver]);
  const state = roomState({
    status: snapshot.status,
    connection: shownConnection(live),
    remainingMs: over ? 0 : null,
    isRegisteredOnSocket: snapshot.isRegistered,
    leaderHandle: snapshot.leaderHandle,
    ladderSantim: snapshot.ladderSantim,
    maxSpendSantim: snapshot.maxSpendSantim,
    phaseIndex: live.phase?.index ?? null,
    phaseCount: snapshot.phases.length,
    user,
    myHandle,
    sending: bidding.pending || settling,
    topupRoomSantim: topupRoom !== undefined && Number.isSafeInteger(topupRoom) ? topupRoom : null,
  });
  const leading = isLeading(user, snapshot.leaderHandle, myHandle);
  useOutbidHaptic(
    leading,
    snapshot.leaderHandle !== null && myHandle !== null && snapshot.leaderHandle !== myHandle,
  );
  const off = shownConnection(live) !== "live";

  /** The clock on a fresh `Date.now()`, not the last tick (F03b note, Q7): at 0:00 nothing is sent (B9). */
  const { remainingMs: leftAt } = live;
  const { deadlineAt } = snapshot;
  const atZero = useCallback(() => {
    const left = leftAt(Date.now());
    if (left === null || left > 0) return false;
    setTapEndedFor(deadlineAt);
    return true;
  }, [leftAt, deadlineAt]);
  const send = (button: BiddableButton) => {
    if (atZero()) return;
    bidding.bid({ expectedBidNumber: button.bidNumber });
  };
  const onBid = (button: BiddableButton) => {
    if (quiet || atZero()) return;
    // C1 on a first bid until it is confirmed in this drop (B13); else the bid goes.
    const step = bidStep(prompts, {
      owner: bidding.owner,
      dropId,
      first: button.state === "ready",
    });
    if (step === "send") return send(button);
    // The sheet opens where the button was: a double tap's second tap must not confirm C1.
    hush();
    setC1Fee(button.feeSantim);
  };
  const biddable =
    state.kind === "player" && (state.button.state === "ready" || state.button.state === "back")
      ? state.button
      : null;
  // The server changed the state under the sheet so that it no longer fits (reconnecting, paused, ended, the user's
  // bid counted elsewhere…): closed, and it opens again only on a tap (F06b Q3). C1 needs a first bid; someone else's
  // bid doesn't change that. C1's button names the fee the user tapped: if the room's button names another one, C1
  // closes in the same render, so its label never changes on screen under the finger (F06d M2, F06f reviews M2/Q5).
  const sheetFits = c1Fee !== null && biddable?.state === "ready" && biddable.feeSantim === c1Fee;
  if (c1Fee !== null && !sheetFits) setC1Fee(null);

  let body: ReactNode;
  if (state.kind === "spectator") {
    // The gate shows the lobby instead (F23a); nothing to offer here.
    body = null;
  } else if (state.button.state === "syncing" && failed) {
    // The user's state couldn't be read and no `you` came: say so and offer to read it again (Q1).
    body = <GenericError onRetry={retry} busy={retrying} />;
  } else {
    body = (
      <>
        {/* Always mounted, so becoming outbid is announced whatever came first (A3). */}
        <StatusLine {...(state.status ?? { status: "none" })} />
        {state.spend ? (
          <SpendBar
            bidsLeft={state.spend.bidsLeft}
            spentSantim={state.spend.spentSantim}
            maxSpendSantim={state.spend.maxSpendSantim}
            today={state.spend.today}
          />
        ) : null}
        {state.button.state === "topup" &&
        "chipsSantim" in state.button &&
        state.button.chipsSantim.length > 0 ? (
          <QuickTopup
            chipsSantim={state.button.chipsSantim}
            amountSantim={state.button.amountSantim}
            onTopup={setTopupFor}
            focusAfter={topupFocus}
          />
        ) : null}
        <BidButton {...buttonProps(state.button, onBid, setTopupFor)} />
        {state.hint ? <Hint hint={state.hint} /> : null}
        {state.limitsLink ? (
          <Link
            href="/settings/limits/"
            prefetch={false}
            className="flex min-h-12 items-center justify-center text-body font-bold text-link underline"
          >
            {t("dailyLink")}
          </Link>
        ) : null}
      </>
    );
  }

  return (
    <section
      ref={barRef}
      className="relative shrink-0 rounded-t-sheet bg-white px-4 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-v1-sheet"
    >
      <EndWatch live={live} onChange={setEnded} />
      {/* The bid's answers: always mounted, above the bar, so each new toast is read once (B7). */}
      <ToastSlot className="pointer-events-none absolute inset-x-4 bottom-full mb-3">
        {bidding.toast ? (
          <BidToast
            key={bidding.toast.answeredAt}
            last={bidding.toast}
            newestSeq={Math.max(snapshot.seq, snapshot.bidCount)}
            connected={shownConnection(live) === "live"}
          />
        ) : null}
      </ToastSlot>
      {biddable ? (
        // Open only while the state still fits C1: a state the server changed closes it.
        <BidSheet
          open={sheetFits}
          entryFeeSantim={snapshot.entryFeeSantim}
          ladderSantim={snapshot.ladderSantim}
          maxSpendSantim={snapshot.maxSpendSantim}
          feeSantim={biddable.feeSantim}
          onConfirm={() => {
            if (quiet) return;
            setC1Fee(null);
            // Past 0:00 nothing is agreed to or sent: C1 isn't kept as confirmed (B9, review L2).
            if (atZero()) return;
            prompts.confirm(bidding.owner, dropId);
            send(biddable);
          }}
          onClose={() => setC1Fee(null)}
        />
      ) : null}
      {signedIn ? (
        // Always mounted for a signed-in user (F06c D6): B4 outlives C9a once the new balance lands, and a top-up still
        // running shows as running when the sheet opens again.
        <RoomTopupSheet
          open={topupFor !== null}
          onClose={closeTopup}
          neededSantim={topupFor ?? undefined}
          signedIn={signedIn}
          onPaid={resync}
          finalPhase={isFinalPhase(live.phase?.index ?? null, snapshot.phases.length)}
          returnFocus={topupFocus}
          deps={topupDeps}
        />
      ) : null}
      <div className="flex flex-col gap-3">
        <div className="flex flex-col items-center gap-2">
          <RoomBoundary fallback={null}>
            <ClockCapsule {...clockOf(live, over)} />
          </RoomBoundary>
          {live.phase ? (
            <div className="w-full max-w-60">
              <RoomBoundary fallback={null}>
                <PhaseBar count={live.phase.count} current={live.phase.index} offline={off} />
              </RoomBoundary>
            </div>
          ) : null}
        </div>
        {body}
      </div>
    </section>
  );
}

/**
 * The toast for a bid's answer (design-spec §3, §5 C3, C8; F06b Q2). "· you're leading" only while no newer bid is
 * known than the one the server just accepted: the status line and the button follow `you` (rule 2).
 */
function BidToast({
  last,
  newestSeq,
  connected,
}: {
  last: LastBid;
  newestSeq: number;
  connected: boolean;
}) {
  const t = useT("live");
  const formatEtb = useFormatEtb();
  const formatNumber = useFormatNumber();
  const { answer } = last;
  const placed = answer.kind === "placed" ? answer : null;
  // On a live socket only: a stale one hasn't said whether someone bid since (L3).
  const leading = placed !== null && connected && newestSeq <= placed.seq;
  // What the region reads stays as it was when the toast came: a change inside a polite region is read again (A2).
  const [spokenLeading] = useState(leading);
  switch (answer.kind) {
    case "placed": {
      const fee = formatEtb(answer.feeSantim);
      const bodyOf = (lead: boolean) => (lead ? t("placedBody", { fee }) : fee);
      return (
        <Toast
          tone="success"
          title={t("placedTitle", { n: answer.bidNumber })}
          body={
            <>
              <span aria-hidden="true">{bodyOf(leading)}</span>
              <span className="sr-only">{bodyOf(spokenLeading)}</span>
            </>
          }
        />
      );
    }
    case "tooLate":
      return (
        <Toast
          tone="info"
          title={t("toastTitle")}
          body={
            answer.lateByMs === null
              ? t("toastBodyNoTime")
              : t("toastBody", { seconds: formatNumber(lateSeconds(answer.lateByMs)) })
          }
        />
      );
    case "feeChanged":
      return <Toast tone="info" title={t("feeChanged")} />;
    case "flagOff":
      return <Toast tone="info" title={t("flagOffTitle")} body={t("notCharged")} />;
    case "failed":
      return <Toast tone="info" title={t("failedTitle")} body={t("notCharged")} />;
    case "unknown":
      return <Toast tone="info" title={t("unknownTitle")} body={t("unknownBody")} />;
    default:
      return null;
  }
}

/**
 * The lobby (0.13.0, B21): a drop the user hasn't joined, LIVE or PAUSED — its clock, phase and counts, never the
 * feed, the leader or a bid bar. From `LiveDrop.lobby`, or before B21 from the snapshot of a non-player.
 */
function RoomLobby({ live, dropId }: { live: LiveDrop; dropId: string }) {
  // The gate's read (not a second `useLiveDrop`, which would follow the drop as a room listener: review Q2).
  const t = useT();
  const formatNumber = useFormatNumber();
  const fields = lobbyOf(live);
  if (fields === null) return <RoomLoading />;
  const serverOffsetMs = live.serverOffsetMs!;
  const clock: ClockCapsuleProps =
    fields.deadlineAt === null
      ? { mode: "ended" }
      : fields.status === "PAUSED"
        ? { mode: "paused", pausedAt: fields.pausedAt, deadlineAt: fields.deadlineAt }
        : shownConnection(live) !== "live"
          ? { mode: "offline", deadlineAt: fields.deadlineAt, serverOffsetMs }
          : {
              mode: "live",
              phaseIndex: fields.phaseIndex,
              deadlineAt: fields.deadlineAt,
              serverOffsetMs,
            };
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col bg-paper" data-lobby>
      <header className="grid min-h-13 shrink-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2 px-4 pt-1">
        <div className="row-span-2">
          <BackLink dropId={dropId} />
        </div>
        <h1 className="col-start-2 text-body font-bold text-indigo">{t("live.roomTitle")}</h1>
        <div className="col-start-3 row-start-1">
          <RoomBoundary fallback={null}>
            <PhaseBadge phaseIndex={fields.phaseIndex} resetS={fields.resetS} />
          </RoomBoundary>
        </div>
        <p className="col-span-2 col-start-2 text-small text-v1-secondary">
          <span
            aria-hidden="true"
            className="mr-1.5 inline-block size-2 rounded-full bg-phase-4 align-middle"
          />
          {t("live.liveSub", { count: formatNumber(fields.registeredCount) })}
        </p>
      </header>
      <div className="flex flex-1 flex-col items-center justify-center gap-3 px-4">
        <RoomBoundary fallback={null}>
          <ClockCapsule {...clock} />
        </RoomBoundary>
        <p className="text-body text-v1-body">
          <span className="font-bold">{formatNumber(fields.bidCount)}</span>{" "}
          {t("live.bidsLabel", { count: fields.bidCount })}
        </p>
      </div>
    </main>
  );
}

/** What the lobby shows: the server's lobby fields, or a non-player's snapshot before B21. */
function lobbyOf(live: LiveDrop) {
  const lobby = live.lobby;
  if (lobby !== null) {
    return {
      status: lobby.status,
      deadlineAt: lobby.deadlineAt,
      pausedAt: lobby.pausedAt,
      phaseIndex: lobby.phase.index,
      resetS: lobby.phase.resetS,
      registeredCount: lobby.registeredCount,
      bidCount: lobby.bidCount,
    };
  }
  const snapshot = live.snapshot;
  if (snapshot === null || snapshot.phaseIndex === null || snapshot.resetS === null) return null;
  return {
    status: snapshot.status,
    deadlineAt: snapshot.deadlineAt,
    pausedAt: snapshot.pausedAt ?? live.pause?.serverTime ?? null,
    phaseIndex: snapshot.phaseIndex,
    resetS: snapshot.resetS,
    registeredCount: snapshot.registeredCount,
    bidCount: snapshot.bidCount,
  };
}

/** No session, so no live ticket (0.13.0, F23 Q2): the sign-in error with Try again, which signs in again. */
function RoomNoSession({ session }: { session: Session }) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  return (
    <RoomShell>
      <h1 className="sr-only">{t("live.roomTitle")}</h1>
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
  const t = useT();
  return (
    <RoomShell>
      <h1 className="sr-only">{t("live.roomTitle")}</h1>
      <States state="loading" count={1} />
    </RoomShell>
  );
}

/** G3: no snapshot and no network. The socket retries by itself; "Try again" loads the room again. */
function RoomOffline() {
  const t = useT();
  return (
    <RoomShell>
      <h1 className="sr-only">{t("live.roomTitle")}</h1>
      {/* The socket retries by itself, at once when the device is back online. A reload while offline would land on
          the WebView's own error page, outside the mini-app (Q3), so "Try again" reloads only when online. */}
      <States
        state="offline"
        onRetry={() => {
          if (navigator.onLine) window.location.reload();
        }}
      />
    </RoomShell>
  );
}

/**
 * The server closed this connection (4409: the same user opened too many, this was the oldest) and the contract says
 * not to reconnect by itself. "Try again" is the user's own tap: a reload, only when online (as RoomOffline, Q3).
 */
function RoomReplaced() {
  const t = useT();
  return (
    <RoomShell>
      <h1 className="sr-only">{t("live.roomTitle")}</h1>
      <GenericError
        busy={false}
        focusTitle
        onRetry={() => {
          if (navigator.onLine) reloadPage();
        }}
      />
    </RoomShell>
  );
}

/** `focusTitle`: it replaced the loading screen after the socket's NOT_FOUND, so its title takes focus (review A2). */
function RoomNotFound({ focusTitle = false }: { focusTitle?: boolean }) {
  const t = useT();
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    if (focusTitle) heading.current?.focus({ preventScroll: true });
  }, [focusTitle]);
  return (
    <RoomShell>
      <h1 className="sr-only">{t("live.roomTitle")}</h1>
      <section className="flex flex-col items-center gap-6 py-8 text-center">
        <h2
          ref={heading}
          tabIndex={focusTitle ? -1 : undefined}
          className="text-title text-indigo outline-none"
        >
          {t("detail.notFound")}
        </h2>
        <Link
          href="/?tab=live"
          prefetch={false}
          className="flex min-h-12 items-center justify-center text-body font-bold text-link underline"
        >
          {t("states.nextDrops")}
        </Link>
      </section>
    </RoomShell>
  );
}

function RoomShell({ children, dropId = null }: { children: ReactNode; dropId?: string | null }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col bg-paper px-4 pb-6">
      <header className="flex min-h-13 items-center">
        <BackLink dropId={dropId} />
      </header>
      {children}
    </main>
  );
}
