"use client";

// V3's drop cards on Home (docs/drop-handoff-v3/FRONTEND.md §5; F77): the short card (first in a list) and the row card
// (the rest), each upcoming or live. Every state §5.5 gives from today's data (plan D9–D12):
// - upcoming, joined or not: the UPCOMING pill or "✓ You're in", the 3-box counter to the start, Join · fee or "You're
//   in · waiting room";
// - live, joined or not: the LIVE pill, the live clock and phase (signed in: the card follows the drop through a slot),
//   "Join live · fee" or "Back to the live drop";
// - ended (LIVE past its deadline, before `closed`): "Drop ended · result coming", no button; an end from the socket or
//   the cache takes the card out (F75b), as settled and cancelled drops leave the list;
// - guest: soft buttons that go to sign-in and back to that drop's join, and no clock on a live card (no ticket, B21a).
// The counter runs on the shared ticker with the server's offset: the live slots' pong offset, else the shared lists'
// X-Server-Time (a guest's, F83 plan D7). No card says LIVE from a clock alone: at 0 a signed-in card follows its drop and shows LIVE, and its button the
// socket's status, once the socket says the drop runs ("starting" until then); a guest's card stays upcoming until its
// row's status says LIVE (the PM, 5 Dec 2026).
// Amounts come from the drop (rule 7). No bell (the owner). Launch mode hides small counts (F83 plan D4).
import { queryKeys, type Schemas } from "@drop/api";
import { formatCountdown, remainingMs as remainingTo } from "@drop/core-ts";
import { useDateLine, useFormatEtb, useT } from "@drop/i18n";
import { NO_TIME, useNow, useNowSelect } from "@drop/ui";
import { CounterBoxes, PhaseLabel, StatusPill } from "@drop/ui/kit";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useId, useState, type ReactNode, type Ref } from "react";
import { ShellLink } from "../../shell/shell-link";
import { cardAction, detailHref } from "../drops/drop-card-action";
import { isRunning } from "../drops/drops-filter";
import { useEndedInCache } from "../drops/ended-drop";
import { isEndedStatus } from "../drops/ended-statuses";
import { useCardClock, useFollowedDrop, type CardPhase } from "../drops/live-clock";
import {
  CardAction,
  CardBox,
  JoinedTag,
  Players,
  Prize,
  RowAction,
  Stage,
  useServerMinute,
  type CardButton,
} from "./card-parts";
import { useDayWord } from "./day-word";
import { useShowsCount } from "./launch-mode";
import { useHomeOffset } from "./server-offset";
import { signInHref } from "./sign-in-href";

type Drop = Schemas["DropSummary"];

/** The shared ticker's beat (`useNow`'s default), so the flip and the counter read the same time. */
const TICK_MS = 250;

/** The first drop in a list is the short card, the rest are rows (FRONTEND §5.1–5.2). */
export type CardShape = "short" | "row";

/** The short card's stage: the phone's 208 px, or the desktop Home's 160 px (F93's board). */
export type CardSize = "phone" | "desktop";

type CardProps = {
  drop: Drop;
  shape: CardShape;
  size?: CardSize;
  /** Signed out: soft buttons to sign-in, no live clock. */
  guest: boolean;
  priority?: boolean;
  /** False while the list it came from is read again because it was out of date: a live card waits (F75b). */
  listSettled?: boolean;
};

/**
 * A drop's card on Home: live by its row's status, or, signed in, an upcoming one whose counter reached 0 (it follows the
 * drop to hear whether it runs); else upcoming. A guest has no socket to hear it from: the row's status alone.
 */
export function HomeCard({
  drop,
  shape,
  size = "phone",
  guest,
  priority = false,
  listSettled = true,
}: CardProps) {
  // Worked out on each render from the ticker, never latched (review Q2): a postponed drop's new `startAt` counts down
  // again (L5), and a server offset learned later moves the flip with it. Re-renders once, at the flip.
  const reached = useStartReached(drop.startAt, !guest && !isRunning(drop));
  return isRunning(drop) || reached ? (
    <LiveCard
      drop={drop}
      shape={shape}
      size={size}
      guest={guest}
      priority={priority}
      listSettled={listSettled}
    />
  ) : (
    <UpcomingCard drop={drop} shape={shape} size={size} guest={guest} priority={priority} />
  );
}

/** Time to `startAt` on the server's clock (`useHomeOffset`: the pong's, else the shared lists'; the phone's before any). */
const startRemaining = (startAt: string, now: number, offsetMs: number | null) =>
  remainingTo({ deadlineMs: Date.parse(startAt), clientNowMs: now, serverOffsetMs: offsetMs ?? 0 });

/** Whether the counter has reached `startAt` (only asked for a signed-in, upcoming card: `watch`). */
export function useStartReached(startAt: string, watch: boolean): boolean {
  const offset = useHomeOffset();
  return useNowSelect(
    TICK_MS,
    (now) => watch && now !== null && startRemaining(startAt, now, offset) === 0,
  );
}

/** The counter on the one ticker, its own leaf: only it re-renders each tick, not the card (review Q3). */
export function StartCounter({ startAt }: { startAt: string }) {
  const offset = useHomeOffset();
  const now = useNow();
  return <CounterBoxes remainingMs={now === null ? null : startRemaining(startAt, now, offset)} />;
}

/**
 * The card's one action (drop-card-action.ts), worded for Home; a guest's Join goes to sign-in and back (D13). `soft`:
 * the desktop Home's cards, whose page has one strong button, Next up's (F97 plan D6): a strong button drawn soft.
 */
export function useAction(drop: Drop, guest: boolean, soft = false): CardButton | null {
  const action = useActionOf(drop, guest);
  return soft && action?.variant === "strong" ? { ...action, variant: "soft" } : action;
}

function useActionOf(drop: Drop, guest: boolean): CardButton | null {
  const card = useT("dropCard");
  const home = useT("home");
  const etb = useFormatEtb();
  const action = cardAction(drop);
  if (action === null) return null;
  switch (action.kind) {
    case "enterLive":
      return { label: home("backLive"), href: href(action.href), variant: "strong", joined: true };
    case "inSoon":
      return { label: card("inSoon"), href: href(action.href), variant: "joined", joined: true };
    case "joinLive":
    case "join": {
      // A free drop's price is "Free", never "ETB 0" (V2's "Join · Free", F26a review M1).
      const label =
        action.feeSantim === 0
          ? home("joinFree")
          : card(action.kind, { entry: etb(action.feeSantim) });
      return guest
        ? { label, href: signInHref(action.href), variant: "soft", joined: false }
        : { label, href: href(action.href), variant: "strong", joined: false };
    }
  }
}

/** cardAction's links are the app's own paths. */
const href = (path: string) => path as `/${string}`;

/** "Today, 8:00 PM", or "Moved to …" for a postponed drop (V2's `dropCard.moved`, F54). */
export function useWhen(drop: Drop): string {
  const card = useT("dropCard");
  const dateLine = useDateLine();
  const when = dateLine(drop.startAt, useServerMinute(Date.parse(drop.startAt)));
  if (!drop.postponedFromStartAt) return when;
  return card(drop.isRegistered ? "moved" : "movedOpen", { when });
}

function UpcomingCard({
  drop,
  shape,
  size,
  guest,
  priority,
}: Omit<CardProps, "listSettled"> & { priority: boolean }) {
  const action = useAction(drop, guest, size === "desktop");
  const when = useWhen(drop);
  const joined = drop.isRegistered === true;
  const shows = useShowsCount();
  // Launch mode (F83 D4): a small count isn't drawn; the line keeps its "when".
  const players = shows(drop.registeredCount, drop.status) ? <PlayersCount drop={drop} /> : null;
  return shape === "short" ? (
    <ShortCard
      drop={drop}
      state={joined ? "upcoming-joined" : "upcoming"}
      size={size}
      priority={priority}
      pill={joined ? null : <StatusPill kind="upcoming" />}
      corner={joined ? <JoinedTag /> : null}
      bar={<StartsBar counter={<StartCounter startAt={drop.startAt} />} />}
      line={<CountAndWhen players={players} when={when} />}
      action={action}
    />
  ) : (
    <RowCard
      drop={drop}
      state={joined ? "upcoming-joined" : "upcoming"}
      priority={priority}
      tag={<DayTag startAt={drop.startAt} />}
      lines={
        <>
          {players}
          <span className="block">{when}</span>
        </>
      }
      bottom={<StartCounter startAt={drop.startAt} />}
      action={action}
    />
  );
}

/** "2,140 players · Today, 8:00 PM", or the "when" alone when launch mode hides the count. */
function CountAndWhen({ players, when }: { players: ReactNode; when: string }) {
  return players ? (
    <>
      {players}
      <span aria-hidden="true">·</span>
      <span className="min-w-0">{when}</span>
    </>
  ) : (
    <span className="min-w-0">{when}</span>
  );
}

/** "2,140 players" from the list (the lobby's on a followed live drop). */
function PlayersCount({ drop }: { drop: Drop }) {
  const card = useT("dropCard");
  return <Players>{card("players", { count: drop.registeredCount })}</Players>;
}

/** The row tile's day tag: Today, Tomorrow, or the short weekday (plan D4), by the server's clock. */
function DayTag({ startAt }: { startAt: string }) {
  const dayWord = useDayWord();
  const day = dayWord(startAt, useServerMinute(Date.parse(startAt)));
  return (
    <span className="inline-flex h-pill-h items-center rounded-pill bg-indigo px-s-4 text-caption font-bold whitespace-nowrap text-white">
      {day}
    </span>
  );
}

/**
 * A followed card's live state (Home's live card and the Drops tab's big cards, F92): its slot, the socket's view and
 * clock, whether it ended (an end seen once is kept: a drop never un-ends, F75b), whether it runs by the server's word
 * (the row's status, or the socket's: never the clock), whether its result is coming (LIVE past its deadline before
 * `closed`), the drop as its button reads it (the socket's status and `joinOpen`, newer than the row's), and its count.
 */
export function useLiveCard(
  drop: Drop,
  listSettled: boolean,
  { follow = true, lifecycleOnly = false }: { follow?: boolean; lifecycleOnly?: boolean } = {},
) {
  const endedInCache = useEndedInCache(drop.id);
  const [endSeen, setEndSeen] = useState(false);
  const ended = endedInCache || endSeen;
  const { ref, live, followed } = useFollowedDrop(drop.id, {
    listSettled,
    ended,
    follow,
    lifecycleOnly,
  });
  const endNow =
    endedInCache || live.end !== null || (live.status !== null && isEndedStatus(live.status));
  if (endNow && !endSeen) setEndSeen(true);
  const queryClient = useQueryClient();
  // The lists are out of date: marked for their next reader (a mount, a return), never read now (F75 R5).
  useEffect(() => {
    if (endSeen)
      void queryClient.invalidateQueries({ queryKey: queryKeys.allDrops, refetchType: "none" });
  }, [endSeen, queryClient]);
  const clock = useCardClock(drop.id, live, followed);
  // The button follows the socket's status once it speaks (a card that turned live at 0 included); the list's before.
  const actionDrop =
    live.status === null
      ? drop
      : // The socket's status and whether joining is open (a pause closes it), newer than the row's (review L3).
        { ...drop, status: live.status, joinOpen: live.lobby?.joinOpen ?? drop.joinOpen };
  // Running by the server's word: the row's status, or the socket's for a card that reached its start (never the clock).
  const running = isRunning(drop) || (live.status !== null && isRunning({ status: live.status }));
  // LIVE past its deadline, before `closed`: the result is coming (the contract's DropStatus), no button. A deadline the
  // live socket saw pass can't move (later bids are refused): held through a silence after it, never a priced Join or
  // Back again (review L2, as use-overdue.ts). Keyed by that deadline, so a fresh lobby's or snapshot's new one decides.
  const deadline = live.lobby?.deadlineAt ?? live.snapshot?.deadlineAt ?? "";
  const passedLive = followed && !clock.stale && clock.remainingMs === 0 ? deadline : null;
  const [seenPassed, setSeenPassed] = useState<string | null>(null);
  if (passedLive !== null && passedLive !== seenPassed) setSeenPassed(passedLive);
  const resultComing = running && (passedLive !== null || seenPassed === deadline);
  const count = live.lobby?.registeredCount ?? drop.registeredCount;
  return { ref, live, followed, clock, ended, running, resultComing, actionDrop, count };
}

function LiveCard({
  drop,
  shape,
  size,
  guest,
  priority,
  listSettled,
}: CardProps & { priority: boolean; listSettled: boolean }) {
  const home = useT("home");
  const card = useT("dropCard");
  const when = useWhen(drop);
  const shows = useShowsCount();
  // A guest's card shows no clock (D9), so it follows nothing: no slot and no `sub` (F93 L4, as F92's Drops card). It
  // still reads the shared ticker through `useCardClock`; no timer of its own (review L4).
  const { ref, clock, ended, running, resultComing, actionDrop, count } = useLiveCard(
    drop,
    listSettled,
    { follow: !guest },
  );
  const action = useAction(actionDrop, guest, size === "desktop");
  if (ended) return null;
  const state = !running
    ? "starting"
    : resultComing
      ? "ended"
      : drop.isRegistered
        ? "live-joined"
        : "live";
  const pill = <StatusPill kind={running ? "live" : "upcoming"} />;
  // "1,284 bidding · Live now" once it runs; before the server says so, the upcoming line ("2,140 players · Today, …").
  // Launch mode (F83 D4) hides a small count, judged as the drop runs or hasn't started yet.
  const players = shows(count, running ? "LIVE" : "SCHEDULED") ? (
    <Players>{running ? home("bidding", { count }) : card("players", { count })}</Players>
  ) : null;
  const status = running ? home("liveNow") : when;
  const ending = resultComing ? <EndedLine /> : null;
  const timeText = clock.remainingMs === null ? NO_TIME : formatCountdown(clock.remainingMs);
  return shape === "short" ? (
    <ShortCard
      drop={drop}
      state={state}
      size={size}
      priority={priority}
      refFor={ref}
      pill={pill}
      corner={drop.isRegistered ? <JoinedTag /> : null}
      // A guest has no ticket, so no clock (D9): the pill and the count, never a made-up time. Before the server says
      // it runs ("starting"), the upcoming bar at its end, never a live clock.
      bar={
        guest ? null : running ? (
          <LiveBar time={timeText} phase={clock.phase} stale={clock.stale} />
        ) : (
          <StartsBar counter={<CounterBoxes remainingMs={0} />} />
        )
      }
      line={<CountAndWhen players={players} when={status} />}
      action={ending ? null : action}
      footer={ending}
    />
  ) : (
    <RowCard
      drop={drop}
      state={state}
      priority={priority}
      refFor={ref}
      tag={pill}
      lines={
        <>
          {players}
          <span className="block">{status}</span>
        </>
      }
      bottom={
        guest ? null : !running ? (
          <CounterBoxes remainingMs={0} />
        ) : (
          <span
            data-digits
            data-stale={clock.stale || undefined}
            className={`rounded-md bg-paper px-s-4 py-s-2 text-v2-title font-extrabold tabular-nums ${
              clock.stale ? "text-text-3" : "text-indigo"
            }`}
          >
            {timeText}
          </span>
        )
      }
      action={ending ? null : action}
      footer={ending}
    />
  );
}

/** The short upcoming card's white bar: "Starts in" right next to the 3 boxes (FRONTEND §5.1). */
export function StartsBar({ counter }: { counter: ReactNode }) {
  const card = useT("dropCard");
  return (
    <div className="flex items-center gap-s-4 rounded-v2-card bg-white px-s-5 py-s-3 shadow-float">
      <span className="text-caption font-semibold text-text-3">{card("startsIn")}</span>
      {counter}
    </div>
  );
}

/** The short live card's white bar: "Live clock", the time, the phase chip (FRONTEND §5.1). */
export function LiveBar({
  time,
  phase,
  stale,
}: {
  time: string;
  phase: CardPhase | null;
  stale: boolean;
}) {
  const home = useT("home");
  return (
    <div className="flex flex-wrap items-center justify-center gap-s-3 rounded-v2-card bg-white px-s-5 py-s-3 shadow-float">
      <span className="text-caption font-semibold text-text-3">{home("liveClock")}</span>
      <span
        data-digits
        data-stale={stale || undefined}
        className={`text-h2 font-extrabold tabular-nums ${stale ? "text-text-3" : "text-indigo"}`}
      >
        {time}
      </span>
      {phase ? <PhaseLabel phaseKind={phase.phaseKind} resetS={phase.resetS} /> : null}
    </div>
  );
}

/** "Drop ended · result coming" (V2's `home.mEnded`), in place of the button. */
export function EndedLine() {
  const home = useT("home");
  return (
    <p className="mt-s-5 rounded-box bg-paper px-s-5 py-s-4 text-center text-body-s font-bold text-text-2">
      {home("mEnded")}
    </p>
  );
}

/** The short card (FRONTEND §5.1): the stage with its pill, tag and bar; name and prize; players and when; the button. */
function ShortCard({
  drop,
  state,
  size = "phone",
  priority,
  refFor,
  pill,
  corner,
  bar,
  line,
  action,
  footer,
}: {
  drop: Drop;
  state: string;
  size?: CardSize;
  priority: boolean;
  refFor?: Ref<HTMLElement>;
  pill: ReactNode;
  corner: ReactNode;
  bar: ReactNode;
  line: ReactNode;
  action: CardButton | null;
  footer?: ReactNode;
}) {
  const nameId = useId();
  const prize = drop.product.referencePriceSantim ?? null;
  return (
    <CardBox labelledBy={nameId} state={state} refFor={refFor}>
      <Stage
        imageUrl={drop.product.imageMedium ?? drop.product.image}
        priority={priority}
        className={`${size === "desktop" ? "h-40" : "h-52"} rounded-lg`}
      >
        {pill ? <span className="absolute top-s-5 left-s-5">{pill}</span> : null}
        {corner ? <span className="absolute top-s-5 right-s-4">{corner}</span> : null}
        {bar ? (
          <span className="absolute inset-x-s-4 bottom-s-4 flex justify-center">{bar}</span>
        ) : null}
      </Stage>
      <div className="mt-s-5 flex items-start justify-between gap-s-4 px-s-1">
        <h3 id={nameId} className="min-w-0 text-v2-title text-text">
          {/* The stretched link: a tap anywhere on the card opens the Detail (48 px tall on its own line). */}
          <ShellLink
            href={detailHref(drop) ?? "/drops/"}
            className="rounded-xs py-3.5 focus-ring after:absolute after:inset-0"
          >
            {drop.product.name}
          </ShellLink>
        </h3>
        {prize !== null ? <Prize santim={prize} className="text-v2-title" /> : null}
      </div>
      <p className="mt-s-1 flex flex-wrap items-center gap-x-s-2 px-s-1 text-body-s text-text-3">
        {line}
      </p>
      {action ? <CardAction action={action} describedBy={nameId} /> : null}
      {footer}
    </CardBox>
  );
}

/** The row card (FRONTEND §5.2): the 96 px tile with its tag; name, prize, players, when; the counter and the pill. */
function RowCard({
  drop,
  state,
  priority,
  refFor,
  tag,
  lines,
  bottom,
  action,
  footer,
}: {
  drop: Drop;
  state: string;
  priority: boolean;
  refFor?: Ref<HTMLElement>;
  tag: ReactNode;
  lines: ReactNode;
  bottom: ReactNode;
  action: CardButton | null;
  footer?: ReactNode;
}) {
  const nameId = useId();
  const prize = drop.product.referencePriceSantim ?? null;
  return (
    <CardBox labelledBy={nameId} state={state} refFor={refFor}>
      <div className="flex gap-s-5">
        <Stage
          imageUrl={drop.product.imageSmall ?? drop.product.imageMedium ?? drop.product.image}
          priority={priority}
          className="w-24 shrink-0 self-stretch rounded-lg"
        >
          <span className="absolute bottom-s-4 left-s-4">{tag}</span>
        </Stage>
        <div className="flex min-w-0 flex-1 flex-col">
          <h3 id={nameId} className="truncate text-v2-body font-bold text-text">
            {/* The stretched link; its own box 16 px above and below (no change to the line), a 48 px target too. */}
            <ShellLink
              href={detailHref(drop) ?? "/drops/"}
              className="rounded-xs py-4 focus-ring after:absolute after:inset-0"
            >
              {drop.product.name}
            </ShellLink>
          </h3>
          {prize !== null ? <Prize santim={prize} className="text-v2-title" /> : null}
          <div className="mt-s-1 text-body-s text-text-3">{lines}</div>
          {bottom || action ? (
            // The pill carries its price (D1): when it doesn't fit beside the counter it wraps under it.
            <div className="mt-s-4 flex flex-wrap items-center gap-s-3">
              {bottom}
              {action ? <RowAction action={action} describedBy={nameId} /> : null}
            </div>
          ) : null}
        </div>
      </div>
      {footer}
    </CardBox>
  );
}
