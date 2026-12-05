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
// The counter runs on the shared ticker with the live slots' server offset (a guest has no socket: the phone's clock, plan
// D10). No card says LIVE from a clock alone: at 0 a signed-in card follows its drop and shows LIVE, and its button the
// socket's status, once the socket says the drop runs ("starting" until then); a guest's card stays upcoming until its
// row's status says LIVE (the PM, 5 Dec 2026).
// Amounts come from the drop (rule 7). No bell (Q5), no launch mode (Q6).
import { queryKeys, type Schemas } from "@drop/api";
import { formatCountdown, remainingMs as remainingTo } from "@drop/core-ts";
import { useDateLine, useFormatEtb, useT } from "@drop/i18n";
import { NO_TIME, useNow } from "@drop/ui";
import { CounterBoxes, PhaseLabel, StatusPill } from "@drop/ui/kit";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useId, useState, type ReactNode, type Ref } from "react";
import { ShellLink } from "../../shell/shell-link";
import { cardAction, detailHref } from "../drops/drop-card-action";
import { isRunning } from "../drops/drops-filter";
import { useEndedInCache } from "../drops/ended-drop";
import { isEndedStatus } from "../drops/ended-statuses";
import { useCardClock, useFollowedDrop, type CardPhase } from "../drops/live-clock";
import { useLiveSlots } from "../drops/live-slots";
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
import { signInHref } from "./sign-in-href";

type Drop = Schemas["DropSummary"];

/** The first drop in a list is the short card, the rest are rows (FRONTEND §5.1–5.2). */
export type CardShape = "short" | "row";

type CardProps = {
  drop: Drop;
  shape: CardShape;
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
export function HomeCard({ drop, shape, guest, priority = false, listSettled = true }: CardProps) {
  const [started, setStarted] = useState(false);
  const start = useCallback(() => setStarted(true), []);
  return isRunning(drop) || (started && !guest) ? (
    <LiveCard
      drop={drop}
      shape={shape}
      guest={guest}
      priority={priority}
      listSettled={listSettled}
    />
  ) : (
    <UpcomingCard drop={drop} shape={shape} guest={guest} priority={priority} onStart={start} />
  );
}

/** Time to the drop's start on the one ticker and the server's offset (the phone's before any: REST has no clock). */
function useStartRemaining(startAt: string): number | null {
  const slots = useLiveSlots();
  const now = useNow();
  return now === null
    ? null
    : remainingTo({
        deadlineMs: Date.parse(startAt),
        clientNowMs: now,
        serverOffsetMs: slots.offsetMs() ?? 0,
      });
}

/** The card's one action (drop-card-action.ts), worded for Home; a guest's Join goes to sign-in and back (D13). */
function useAction(drop: Drop, guest: boolean): CardButton | null {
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
function useWhen(drop: Drop): string {
  const card = useT("dropCard");
  const dateLine = useDateLine();
  const when = dateLine(drop.startAt, useServerMinute(Date.parse(drop.startAt)));
  if (!drop.postponedFromStartAt) return when;
  return card(drop.isRegistered ? "moved" : "movedOpen", { when });
}

function UpcomingCard({
  drop,
  shape,
  guest,
  priority,
  onStart,
}: Omit<CardProps, "listSettled"> & { priority: boolean; onStart: () => void }) {
  const card = useT("dropCard");
  const remaining = useStartRemaining(drop.startAt);
  const reached = remaining === 0;
  useEffect(() => {
    if (reached) onStart();
  }, [reached, onStart]);
  const action = useAction(drop, guest);
  const when = useWhen(drop);
  const joined = drop.isRegistered === true;
  const players = <PlayersCount drop={drop} />;
  return shape === "short" ? (
    <ShortCard
      drop={drop}
      state={joined ? "upcoming-joined" : "upcoming"}
      priority={priority}
      pill={joined ? null : <StatusPill kind="upcoming" />}
      corner={joined ? <JoinedTag /> : null}
      bar={
        <div className="flex items-center gap-s-4 rounded-v2-card bg-white px-s-5 py-s-3 shadow-float">
          <span className="text-caption font-semibold text-text-3">{card("startsIn")}</span>
          <CounterBoxes remainingMs={remaining} />
        </div>
      }
      line={
        <>
          {players}
          <span aria-hidden="true">·</span>
          <span className="min-w-0">{when}</span>
        </>
      }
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
      bottom={<CounterBoxes remainingMs={remaining} />}
      action={action}
    />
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

function LiveCard({
  drop,
  shape,
  guest,
  priority,
  listSettled,
}: CardProps & { priority: boolean; listSettled: boolean }) {
  const home = useT("home");
  const card = useT("dropCard");
  const when = useWhen(drop);
  const endedInCache = useEndedInCache(drop.id);
  // An end seen once (the socket's event or ended status, or the drop's own cache) is kept: a drop never un-ends, and
  // the card stays gone (F75b, as V2's card).
  const [endSeen, setEndSeen] = useState(false);
  const ended = endedInCache || endSeen;
  const { ref, live, followed } = useFollowedDrop(drop.id, { listSettled, ended });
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
  const action = useAction(live.status === null ? drop : { ...drop, status: live.status }, guest);
  // Running by the server's word: the row's status, or the socket's for a card that reached its start (never the clock).
  const running = isRunning(drop) || (live.status !== null && isRunning({ status: live.status }));
  if (ended) return null;
  // LIVE past its deadline, before `closed`: the result is coming (the contract's DropStatus), no button.
  const resultComing = running && followed && !clock.stale && clock.remainingMs === 0;
  const state = !running
    ? "starting"
    : resultComing
      ? "ended"
      : drop.isRegistered
        ? "live-joined"
        : "live";
  const pill = <StatusPill kind={running ? "live" : "upcoming"} />;
  const count = live.lobby?.registeredCount ?? drop.registeredCount;
  // "1,284 bidding · Live now" once it runs; before the server says so, the upcoming line ("2,140 players · Today, …").
  const players = (
    <Players>{running ? home("bidding", { count }) : card("players", { count })}</Players>
  );
  const status = running ? home("liveNow") : when;
  const ending = resultComing ? <EndedLine /> : null;
  const timeText = clock.remainingMs === null ? NO_TIME : formatCountdown(clock.remainingMs);
  return shape === "short" ? (
    <ShortCard
      drop={drop}
      state={state}
      priority={priority}
      refFor={ref}
      pill={pill}
      corner={drop.isRegistered ? <JoinedTag /> : null}
      // A guest has no ticket, so no clock (D9): the pill and the count, never a made-up time.
      bar={guest ? null : <LiveBar time={timeText} phase={clock.phase} stale={clock.stale} />}
      line={
        <>
          {players}
          <span aria-hidden="true">·</span>
          <span className="min-w-0">{status}</span>
        </>
      }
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
        guest ? null : (
          <span
            data-digits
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

/** The short live card's white bar: "Live clock", the time, the phase chip (FRONTEND §5.1). */
function LiveBar({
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
    <div className="flex flex-wrap items-center gap-s-3 rounded-v2-card bg-white px-s-5 py-s-3 shadow-float">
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
function EndedLine() {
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
        className="h-52 rounded-lg"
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
            {/* The stretched link; its own box 14 px above and below (no change to the line), a 48 px target too. */}
            <ShellLink
              href={detailHref(drop) ?? "/drops/"}
              className="rounded-xs py-3.5 focus-ring after:absolute after:inset-0"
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
