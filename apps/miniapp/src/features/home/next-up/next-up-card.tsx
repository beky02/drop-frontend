"use client";

// Next up's one card (docs/drop-handoff-v3/FRONTEND.md §4 item 3; the board "Home (Next up outbid)"; F80), in F77's card
// style: "NEXT UP" with the drop's pill and count; the name, the big clock or countdown and its line beside the picture;
// the strip; the one priced button; and its foot line. Outbid and leading follow their drop (the same slot as the
// section's follower and Starting soon's card) for the clock, the phase and the room's own numbers (`you`, the
// snapshot's leader and maximum); the row's numbers stand in until the room speaks. Every amount is the server's
// (CLAUDE.md rules 2, 3, 7). Bid back opens the live room: no bid from Home and no sheet (rule 7, O38).
import { serverNowMs, formatCountdown, remainingMs as remainingTo } from "@drop/core-ts";
import { useDateLine, useFormatEtb, useT } from "@drop/i18n";
import type { LiveDrop } from "@drop/live";
import { ArrowUpIcon, CheckIcon, NO_TIME, noBreak, useNow } from "@drop/ui";
import {
  Button,
  CounterBoxes,
  StatusPill,
  TrophyIcon,
  isFinalPhase,
  type PhaseKind,
} from "@drop/ui/kit";
import { useEffect, useId, type ReactNode, type Ref } from "react";
import { ShellLink } from "../../../shell/shell-link";
import { cardHref } from "../../drops/drop-card-action";
import { useEndedInCache } from "../../drops/ended-drop";
import { useCardClock, useFollowedDrop } from "../../drops/live-clock";
import { useServerOffset } from "../../drops/live-slots";
import { CardBox, JoinedTag, Players, Stage } from "../card-parts";
import { useShowsCount } from "../launch-mode";
import { rowState } from "../your-drops";
import type { NextUp } from "./pick";

/** `common`'s word for each phase kind (as the kit's PhaseLabel). */
export const PHASE_WORD = {
  WARMUP: "phaseWarmup",
  HEATING: "phaseHeating",
  HOT: "phaseHot",
  FINAL: "phaseFinal",
  LAST: "phaseLast",
} as const satisfies Record<PhaseKind, string>;

/** cardHref's links are the app's own paths. */
export const path = (href: string) => href as `/${string}`;

/** "ETB 168" without "ETB", as the room's spend line ("spent ETB 28 of 168"). */
export const amountOnly = (formatted: string) => formatted.replace(/^ETB\s/, "");

/** The board's big clock (44 px), inline so the shared stylesheet gains no utility (the 290 kB gate). */
const BIG_CLOCK = { fontSize: "44px", lineHeight: "48px", letterSpacing: "-1px" } as const;

type Strip = { tone: "amber" | "green" | "yellow"; icon: ReactNode; text: string };

const STRIP_LOOK: Record<Strip["tone"], string> = {
  amber: "bg-amber-tint text-amber-text",
  green: "bg-green-tint text-green-text",
  yellow: "bg-yellow-tint text-yellow-text",
};

/** The card: NEXT UP and its pill, the name and its lines beside the picture, the strip, the button, the foot. */
function Frame({
  state,
  refFor,
  pill,
  count,
  name,
  main,
  sub,
  picture,
  strip,
  action,
  foot,
}: {
  state: string;
  refFor?: Ref<HTMLElement>;
  pill: ReactNode;
  count: ReactNode;
  name: string;
  main: ReactNode;
  sub: ReactNode;
  picture: ReactNode;
  strip: Strip | null;
  /** The one priced button; none while the drop's join is closed (a pause). */
  action: { label: string; href: `/${string}` } | null;
  foot?: ReactNode;
}) {
  const t = useT("home");
  const nameId = useId();
  return (
    <CardBox labelledBy={nameId} state={state} refFor={refFor}>
      <div className="flex flex-wrap items-center gap-x-s-3 gap-y-s-1">
        {/* The section's heading (the page's h1, then this h2, then the card's name). */}
        <h2 className="text-caption font-extrabold tracking-wide text-link">{t("nextUp")}</h2>
        {pill}
        {count ? <span className="text-caption text-text-3">{count}</span> : null}
      </div>
      {/* A card with only a name (the claim) centres it against the picture (design review D6). */}
      <div className={`mt-s-2 flex gap-s-4 ${main || sub ? "" : "items-center"}`}>
        <div className="flex min-w-0 flex-1 flex-col">
          <h3 id={nameId} className="text-v2-title text-text">
            {name}
          </h3>
          {main}
          {sub}
        </div>
        {picture}
      </div>
      {strip ? (
        <p
          className={`mt-s-4 flex items-center gap-s-2 rounded-box px-s-5 py-s-3 text-body-s font-bold ${STRIP_LOOK[strip.tone]}`}
        >
          {strip.icon}
          <span className="min-w-0">{strip.text}</span>
        </p>
      ) : null}
      {action ? (
        <div className="mt-s-4">
          <Button variant="primary" href={action.href} Link={ShellLink}>
            {action.label}
          </Button>
        </div>
      ) : null}
      {foot ? (
        <p className="mt-s-3 text-center text-caption text-text-3 tabular-nums">{foot}</p>
      ) : null}
    </CardBox>
  );
}

/** The product's picture beside the name (the board's tile with the mint glow). */
function Picture({ imageUrl, children }: { imageUrl: string | null; children?: ReactNode }) {
  return (
    <Stage imageUrl={imageUrl} priority className="h-28 w-24 shrink-0 rounded-lg">
      {children}
    </Stage>
  );
}

/**
 * The live clock (its own leaf: only it re-renders on each tick) and the phase line: "Hot · each bid puts the clock back
 * to 1:00". Frozen and dimmed when the drop isn't followed or its socket is silent (TDD §9); "–:––" before any value.
 */
function LiveClock({
  dropId,
  live,
  followed,
}: {
  dropId: string;
  live: LiveDrop;
  followed: boolean;
}) {
  const t = useT("home");
  const common = useT("common");
  const { remainingMs, phase, stale } = useCardClock(dropId, live, followed);
  return (
    <>
      <span
        data-digits
        data-stale={stale || undefined}
        className={`font-extrabold tabular-nums ${stale ? "text-text-3" : "text-indigo"}`}
        style={BIG_CLOCK}
      >
        {remainingMs === null ? NO_TIME : formatCountdown(remainingMs)}
      </span>
      {phase ? (
        <span
          data-phase={phase.phaseKind}
          className={`text-caption ${isFinalPhase(phase.phaseKind) ? "text-red-text" : "text-text-3"}`}
        >
          {t("nuPhase", {
            phase: common(PHASE_WORD[phase.phaseKind]),
            time: formatCountdown(phase.resetS * 1000),
          })}
        </span>
      ) : null}
    </>
  );
}

/** Time to `startAt` on the server's clock (the slots' offset; the phone's before any, F77 D10), on the one ticker. */
export function useStartRemaining(startAt: string): number | null {
  const offset = useServerOffset();
  const now = useNow();
  return now === null
    ? null
    : remainingTo({
        deadlineMs: Date.parse(startAt),
        clientNowMs: now,
        serverOffsetMs: offset ?? 0,
      });
}

/** A countdown to the start as the big clock ("12:04"), its own leaf. */
function StartClock({ startAt }: { startAt: string }) {
  const remaining = useStartRemaining(startAt);
  return (
    <span data-digits className="font-extrabold text-indigo tabular-nums" style={BIG_CLOCK}>
      {remaining === null ? NO_TIME : formatCountdown(remaining)}
    </span>
  );
}

/** The 3-box counter to the start (the short card's), its own leaf. */
function StartBoxes({ startAt }: { startAt: string }) {
  return <CounterBoxes remainingMs={useStartRemaining(startAt)} />;
}

/** "Today, 8:00 PM" on the server's minute. */
export function useWhen(startAt: string): string {
  const dateLine = useDateLine();
  const offset = useServerOffset();
  const now = useNow(60_000);
  const at =
    now === null
      ? Date.parse(startAt)
      : serverNowMs({ clientNowMs: now, serverOffsetMs: offset ?? 0 });
  return dateLine(startAt, at);
}

export type LiveStep = Extract<NextUp, { type: "outbid" | "leading" }>;

/**
 * Outbid or leading's numbers, the phone's card and the desktop's wide one alike (F97 plan D4): the room's when it has
 * spoken (`you`, the snapshot), the row's until then — whether outbid, the leader, the bidding count (launch mode: none),
 * Bid back's fee, the player's bids and spend, the maximum, and the live room's link. The drop followed through its slot.
 */
export function useLiveStep(pick: LiveStep, listSettled: boolean) {
  const { row } = pick;
  const endedInCache = useEndedInCache(row.dropId);
  const { ref, live, followed } = useFollowedDrop(row.dropId, { listSettled, ended: endedInCache });
  // The room's `you` now, else its last one the section kept through a gap (review L1), else the row's.
  const you = (followed ? live.you : null) ?? pick.followed?.you ?? null;
  const snapshot = followed ? live.snapshot : null;
  const mine = you ?? row.mine;
  const maxSpend = snapshot?.maxSpendSantim ?? row.mine.maxSpendSantim;
  const leader = snapshot?.leaderHandle ?? row.leaderHandle;
  const shows = useShowsCount();
  const raw = snapshot?.registeredCount ?? (followed ? live.lobby?.registeredCount : null) ?? null;
  // Launch mode (F83 D4): no small count, never "0 bidding".
  const count = raw !== null && shows(raw, "LIVE") ? raw : null;
  const href = path(cardHref("/drop/live", { id: row.dropId, code: row.code }) ?? "/me/drops/");
  // The strip, Bid back's fee and the foot all from the card's own `you` (else the row), the same rule the pick used
  // (`rowState`): the pick reads the section's copy a commit later, so on a `you` the card never pairs a new spend line
  // with an old price (review M2, Q4). Only a state the pick hasn't caught up with yet falls back to the pick's.
  const own = rowState(row, you, false);
  const outbid = own.key === "mOut" || (own.key !== "mLead" && pick.type === "outbid");
  const feeSantim =
    own.key === "mOut" ? own.feeSantim : pick.type === "outbid" ? pick.feeSantim : 0;
  return { ref, live, followed, outbid, leader, count, feeSantim, mine, maxSpend, href };
}

/**
 * Outbid or leading: "Outbid by {leader}" with Bid back · {you.nextFeeSantim}, or "You're leading" with Back to the live
 * drop; under it "{left} of {maxBids} bids left · spent {spent} of {max}" (`useLiveStep`'s numbers).
 */
function LiveStepCard({ pick, listSettled }: { pick: LiveStep; listSettled: boolean }) {
  const t = useT("home");
  const etb = useFormatEtb();
  const { row } = pick;
  const { ref, live, followed, outbid, leader, count, feeSantim, mine, maxSpend, href } =
    useLiveStep(pick, listSettled);
  return (
    <Frame
      state={outbid ? "next-outbid" : "next-leading"}
      refFor={ref}
      pill={<StatusPill kind="live" />}
      count={count === null ? null : t("bidding", { count })}
      name={row.product.name}
      main={<LiveClock dropId={row.dropId} live={live} followed={followed} />}
      sub={null}
      picture={<Picture imageUrl={row.product.imageSmall ?? row.product.image} />}
      strip={
        outbid
          ? {
              tone: "amber",
              icon: <ArrowUpIcon className="size-4" />,
              text: leader ? t("nuOutbid", { handle: leader }) : t("mOutbid"),
            }
          : { tone: "green", icon: <CheckIcon className="size-4" />, text: t("mLead") }
      }
      action={{
        label: outbid ? t("nuBidBack", { fee: noBreak(etb(feeSantim)) }) : t("backLive"),
        href,
      }}
      foot={t("nuSpend", {
        left: Math.max(0, mine.maxBids - mine.bidsUsed),
        maxBids: mine.maxBids,
        spent: noBreak(etb(mine.spentSantim)),
        maxSpend: amountOnly(etb(maxSpend)),
      })}
    />
  );
}

/** A prize waiting on the winner: "You won!" (or "We couldn't reach you") and Claim your prize → the claim. */
function ClaimCard({ pick }: { pick: Extract<NextUp, { type: "claim" }> }) {
  const t = useT("home");
  const states = useT("states");
  const { claim } = pick;
  return (
    <Frame
      state="next-claim"
      pill={null}
      count={null}
      name={claim.productName}
      main={null}
      sub={null}
      picture={
        // `pendingClaim` carries no picture (and Home reads nothing more for one): the trophy on the stage.
        <Picture imageUrl={null}>
          <span className="absolute inset-0 flex items-center justify-center text-yellow-text">
            <TrophyIcon className="size-10" />
          </span>
        </Picture>
      }
      strip={{
        tone: "yellow",
        icon: <TrophyIcon className="size-4" />,
        text: claim.status === "UNREACHABLE" ? states("urTitle") : t("nuWon"),
      }}
      action={{
        label: t("nuClaim"),
        href: path(
          cardHref("/claim", { id: claim.dropId, code: claim.code }) ?? "/me/drops/?tab=finished",
        ),
      }}
    />
  );
}

/** A joined drop starting within 15 minutes: the countdown and Go to waiting room. */
function WaitingCard({ pick }: { pick: Extract<NextUp, { type: "waiting" }> }) {
  const t = useT("home");
  const card = useT("dropCard");
  const { drop } = pick;
  const when = useWhen(drop.startAt);
  return (
    <Frame
      state="next-waiting"
      pill={<JoinedTag />}
      count={null}
      name={drop.product.name}
      main={
        <>
          <span className="mt-s-1 text-caption font-semibold text-text-3">{card("startsIn")}</span>
          <StartClock startAt={drop.startAt} />
        </>
      }
      sub={<span className="text-caption text-text-3">{when}</span>}
      picture={
        <Picture
          imageUrl={drop.product.imageSmall ?? drop.product.imageMedium ?? drop.product.image}
        />
      }
      strip={null}
      action={{
        label: t("nuToWaiting"),
        href: path(cardHref("/drop/wait", drop) ?? "/me/drops/"),
      }}
    />
  );
}

export type JoinStep = Extract<NextUp, { type: "join" }>;

/** "Join · ETB 10", "Join live · ETB 10", or "Join · Free" for a free drop (V2's word, F26a review M1). */
export function useJoinLabel(pick: JoinStep): string {
  const home = useT("home");
  const card = useT("dropCard");
  const etb = useFormatEtb();
  if (pick.feeSantim === 0) return home("joinFree");
  return pick.live
    ? card("joinLive", { entry: etb(pick.feeSantim) })
    : home("join", { fee: etb(pick.feeSantim) });
}

/** The next drop not joined, upcoming: the short card's content (pill, players, name, counter, when) and Join. */
function JoinUpcomingCard({ pick }: { pick: JoinStep }) {
  const card = useT("dropCard");
  const { drop } = pick;
  const when = useWhen(drop.startAt);
  const shows = useShowsCount();
  return (
    <Frame
      state="next-join"
      pill={<StatusPill kind="upcoming" />}
      // Launch mode (F83 D4): a small count isn't drawn, never "0 players".
      count={
        shows(drop.registeredCount, drop.status) ? (
          <Players>{card("players", { count: drop.registeredCount })}</Players>
        ) : null
      }
      name={drop.product.name}
      main={
        <span className="mt-s-2">
          <StartBoxes startAt={drop.startAt} />
        </span>
      }
      sub={<span className="mt-s-1 text-caption text-text-3">{when}</span>}
      picture={
        <Picture
          imageUrl={drop.product.imageSmall ?? drop.product.imageMedium ?? drop.product.image}
        />
      }
      strip={null}
      action={{ label: useJoinLabel(pick), href: pick.href }}
    />
  );
}

/**
 * The next drop not joined, live: the live card's content (LIVE, the bidding count, the clock and phase, through its
 * slot) and Join live. While the socket says its join is closed (a pause) the card stays, without the button, and comes
 * back on the resume; only its end makes the section skip it for good (review Q2).
 */
function JoinLiveCard({ pick, onSkip }: { pick: JoinStep; onSkip: (dropId: string) => void }) {
  const home = useT("home");
  const { drop } = pick;
  const endedInCache = useEndedInCache(drop.id);
  const { ref, live, followed } = useFollowedDrop(drop.id, { ended: endedInCache });
  const ended = endedInCache || live.end !== null;
  useEffect(() => {
    if (ended) onSkip(drop.id);
  }, [ended, drop.id, onSkip]);
  const joinClosed = followed && live.lobby?.joinOpen === false;
  const count = live.lobby?.registeredCount ?? drop.registeredCount;
  const shows = useShowsCount();
  const label = useJoinLabel(pick);
  return (
    <Frame
      state="next-join-live"
      refFor={ref}
      pill={<StatusPill kind="live" />}
      count={shows(count, "LIVE") ? home("bidding", { count }) : null}
      name={drop.product.name}
      main={<LiveClock dropId={drop.id} live={live} followed={followed} />}
      sub={null}
      picture={
        <Picture
          imageUrl={drop.product.imageSmall ?? drop.product.imageMedium ?? drop.product.image}
        />
      }
      strip={null}
      action={joinClosed ? null : { label, href: pick.href }}
    />
  );
}

export function NextUpCard({
  pick,
  listSettled,
  onSkip,
}: {
  pick: NextUp;
  /** False while My drops is read again because it was out of date: a live card waits (F75b). */
  listSettled: boolean;
  onSkip: (dropId: string) => void;
}) {
  switch (pick.type) {
    // Keyed by drop: another drop's card is a new instance (its follow waits for its list again, F75b; review Q3), while
    // outbid ⇄ leading on one drop changes in place.
    case "outbid":
    case "leading":
      return <LiveStepCard key={pick.row.dropId} pick={pick} listSettled={listSettled} />;
    case "claim":
      return <ClaimCard key={pick.claim.dropId} pick={pick} />;
    case "waiting":
      return <WaitingCard key={pick.drop.id} pick={pick} />;
    case "join":
      return pick.live ? (
        <JoinLiveCard key={pick.drop.id} pick={pick} onSkip={onSkip} />
      ) : (
        <JoinUpcomingCard key={pick.drop.id} pick={pick} />
      );
  }
}
