"use client";

// The free round's model and pieces (F110; row 13's "3 free round" and Desktop row 7's), shared by the phone page and
// the desktop chunk: who leads, the last bids (bots labelled, the user's own row with `Me.phoneMaskedOwn` only when
// signed in: rule 9), the clock on core-ts with offset 0 (the round is local), the phase line by kind (red only in FINAL
// and LAST: design-spec §2.5), and the free bid button on the live room's own states. No money state at all: no
// balance, fee, spend or top-up; nothing is sent (rule 6).
import { meQuery, type ApiClient } from "@drop/api";
import { formatCountdown, remainingMs } from "@drop/core-ts";
import { useT } from "@drop/i18n";
import { YOU, type PracticeState } from "@drop/practice";
import { NO_TIME } from "@drop/ui";
import {
  AVATAR_PALETTE,
  avatarColour,
  avatarInitial,
  isFinalPhase,
  type PhaseKind,
} from "@drop/ui/kit";
import { useQuery } from "@tanstack/react-query";
import { api as appApi, session as appSession } from "../../lib/api";
import type { Session } from "../../lib/session";
import { useSettledSession } from "../../lib/use-settled-session";
import { PULSE_MS } from "../live/components/bid-bar";
import { useBidLabel, useBidTap } from "../live/components/bid-button";
import { FEED_ROWS } from "../live/components/bid-feed";
import { usePhaseText } from "../live/components/phase-line";
import type { RoomButton, RoomTone } from "../live/room-state";
import { HandIcon, PhoneArt } from "./practice-icons";
import type { PracticeView } from "./use-practice-round";

/** The signed-in user as their own row shows them (rule 9: their own mask, `Me.phoneMaskedOwn`); null for a guest. */
export interface PracticeMe {
  handle: string;
  phoneMask: string;
}

/**
 * `/me`, only with a session (Home's `useMe`: its answer lasts the session, so a visit reads nothing new). A guest's
 * own row is "You" alone (spec 5).
 */
export function usePracticeMe({
  api = appApi,
  session = appSession,
}: { api?: ApiClient; session?: Session } = {}): PracticeMe | null {
  const { signedIn } = useSettledSession(session);
  const { data } = useQuery({ ...meQuery(api), enabled: signedIn });
  return signedIn && data ? { handle: data.handle, phoneMask: data.phoneMaskedOwn } : null;
}

/** What the user's own state makes of the button and the room's tone (the real room's rules, no fee). */
export function playerOf(
  state: PracticeState,
  maxBids: number,
): { button: RoomButton; tone: RoomTone | null } {
  // `feeSantim: 0` never shows: the practice label replaces the fee's ("Bid · practice (free)"), and the room's tests
  // fail on any "ETB" in a round.
  if (state.status === "intro")
    return { button: { state: "ready", feeSantim: 0, bidNumber: 1 }, tone: null };
  // The clock has run out: the button is off (the real room's), whatever the room draws next (Done, in place).
  if (state.status === "ended") return { button: { state: "ended" }, tone: null };
  const leading = state.leader?.by === YOU;
  const bidSoFar = state.bids.some((bid) => bid.by === YOU);
  if (leading) return { button: { state: "leading" }, tone: { kind: "leading" } };
  if (state.myBidsLeft <= 0)
    return { button: { state: "allused", maxBids }, tone: { kind: "allUsed", maxBids } };
  const bidNumber = maxBids - state.myBidsLeft + 1;
  return bidSoFar
    ? { button: { state: "back", feeSantim: 0, bidNumber }, tone: { kind: "outbid" } }
    : { button: { state: "ready", feeSantim: 0, bidNumber }, tone: null };
}

/** A player in the round as the room draws them: a practice bot, or the user ("Selam_42 (you)", or "You"). */
export interface Player {
  bot: boolean;
  /** The name shown: the bot's, the user's handle, or "You". */
  name: string;
  /** The user's handle beside "(you)"; false for a bot and for a guest's "You". */
  withYou: boolean;
  /** The line under it: "practice bot", the user's own mask, or none. */
  line: string | null;
}

export interface FeedRow extends Player {
  seq: number;
  at: string;
}

export interface RoomModel {
  view: PracticeView;
  button: RoomButton;
  tone: RoomTone | null;
  leader: Player | null;
  /** The newest three bids, newest first. */
  rows: FeedRow[];
  /** Time left on the round's clock (core-ts, offset 0); null before the first tick. */
  remainingMs: number | null;
  /** FINAL or LAST: the clock and the phase line red (§2.5). */
  final: boolean;
  phaseKind: PhaseKind | null;
  /** A bid is on offer: "One tap, one bid." shows (not while leading, all used or over). */
  offer: boolean;
  /** The bot that just outbid the user (its name), for the always-mounted live region; else null. */
  outbidBy: string | null;
}

export function useRoomModel(view: PracticeView, me: PracticeMe | null): RoomModel {
  const t = useT("practice");
  const { state, now, maxBids } = view;
  const { button, tone } = playerOf(state, maxBids);
  const player = (by: string): Player =>
    by === YOU
      ? me
        ? { bot: false, name: me.handle, withYou: true, line: me.phoneMask }
        : { bot: false, name: t("you"), withYou: false, line: null }
      : { bot: true, name: by, withYou: false, line: t("bot") };
  // The engine keeps the bids newest first: the board's three, numbered from the round's first.
  const rows = state.bids.slice(0, FEED_ROWS).map((bid, i) => ({
    ...player(bid.by),
    seq: state.bids.length - i,
    at: new Date(bid.atMs).toISOString(),
  }));
  const left =
    state.deadlineMs === null
      ? state.resetS * 1000
      : now === null
        ? null
        : remainingMs({ deadlineMs: state.deadlineMs, clientNowMs: now, serverOffsetMs: 0 });
  const phaseKind = state.phaseKind ?? null;
  return {
    view,
    button,
    tone,
    leader: state.leader ? player(state.leader.by) : null,
    rows,
    remainingMs: left,
    final: phaseKind !== null && isFinalPhase(phaseKind),
    phaseKind,
    offer: button.state === "ready" || button.state === "back",
    outbidBy: tone?.kind === "outbid" && state.leader ? state.leader.by : null,
  };
}

/**
 * A player's round mark: a bot's grey "B"; the user's initial on their handle's colour (the top bar's avatar), or a
 * guest's "You" on the boards' mint (the boards' sizes, by class).
 */
export function Mark({ player, className }: { player: Player; className: string }) {
  return (
    <span
      aria-hidden="true"
      className={`flex flex-none items-center justify-center rounded-pill font-extrabold ${
        player.bot
          ? "bg-line-strong text-text"
          : player.withYou
            ? avatarColour(player.name)
            : AVATAR_PALETTE[2]
      } ${className}`}
    >
      {player.bot ? "B" : avatarInitial(player.name)}
    </span>
  );
}

/** The name, "(you)" kept whole beside a long handle (F13 D4). */
export function PlayerName({ player, className }: { player: Player; className: string }) {
  const live = useT("live");
  return (
    <b className={`flex min-w-0 items-baseline gap-s-1 ${className}`}>
      <span className="truncate">{player.name}</span>
      {player.withYou ? <span className="shrink-0 whitespace-nowrap">{live("you")}</span> : null}
    </b>
  );
}

/** The phase line: "Final phase · each bid puts the clock back to 0:30" (the room's words), red in FINAL and LAST. */
export function PhaseText({ model, className }: { model: RoomModel; className: string }) {
  const { text, red } = usePhaseText(model.phaseKind, model.view.state.resetS);
  return (
    <p
      data-phase={model.phaseKind ?? undefined}
      className={`font-bold ${red ? "text-red-text" : "text-text-3"} ${model.phaseKind ? "" : "first-letter:uppercase"} ${className}`}
    >
      {text}
    </p>
  );
}

/**
 * The clock: pink with red digits in FINAL and LAST (the boards', as the desktop room's stage: §2.5), paper with indigo
 * digits otherwise; the last 10 s pulse, never under reduced motion. A timer named "Time left" that never announces
 * its ticks.
 */
export function ClockFace({ model, className }: { model: RoomModel; className: string }) {
  const common = useT("common");
  const ms = model.remainingMs;
  const pulse = ms !== null && ms > 0 && ms <= PULSE_MS;
  return (
    <div
      data-pulse={pulse || undefined}
      className={`inline-flex ${pulse ? "motion-safe:animate-clock-pulse" : ""}`}
    >
      <p
        role="timer"
        aria-live="off"
        aria-label={common("clockLabel")}
        data-final={model.final || undefined}
        className={`inline-flex items-center rounded-pill font-extrabold tabular-nums ${
          model.final ? "bg-red-tint text-red-text" : "bg-paper text-indigo inset-shadow-ring-1"
        } ${className}`}
      >
        {ms !== null ? (
          <span data-digits>{formatCountdown(ms)}</span>
        ) : (
          <span aria-hidden="true">{NO_TIME}</span>
        )}
      </p>
    </div>
  );
}

const LOOKS = {
  go: "bg-mint text-text active:bg-mint-pressed",
  busy: "bg-mint text-text",
  leading: "border-2 border-green-text bg-green-tint text-green-text",
  off: "bg-disabled-bg text-disabled-text",
} as const;

/** The free bid button: the hand and "Bid · practice (free)" while a bid is on offer; the room's other states as its. */
export function PracticeBidButton({ model, className }: { model: RoomModel; className: string }) {
  const t = useT("practice");
  const { button } = model;
  const { label, look, icon } = useBidLabel(button, t("bid"));
  const { tap, biddable } = useBidTap(button, model.view.bid, undefined);
  return (
    <button
      type="button"
      data-state={button.state}
      aria-disabled={biddable ? undefined : true}
      onClick={tap}
      className={`flex w-full items-center justify-center gap-s-3 font-extrabold focus-ring transition-colors duration-fast ease-standard ${LOOKS[look]} ${className}`}
    >
      <span aria-hidden="true">{biddable ? <HandIcon className="size-5" /> : icon}</span>
      <span>{label}</span>
    </button>
  );
}

/** The round's thumbnail: the boards' phone on the stage tile. */
export function Thumb({ className }: { className: string }) {
  return (
    <span
      className={`flex flex-none items-center justify-center overflow-hidden bg-stage ${className}`}
    >
      <PhoneArt className="mt-1 h-[62%] w-auto" />
    </span>
  );
}

/** "PRACTICE": the tag beside who's in the round. */
export function PracticeChip({ className }: { className: string }) {
  const t = useT("practice");
  return (
    <span
      className={`inline-flex flex-none items-center bg-indigo-tint font-extrabold text-indigo-ink ${className}`}
    >
      {t("pChip")}
    </span>
  );
}
