"use client";

// The panel's when box (F95 plan D8; the boards' grey box). Upcoming: "Starts in", the players, four 64 px boxes on the
// server's clock (core-ts with the socket's offset; the phone's clock before the first pong, F90 L3), the date with the
// Ethiopian date, and how many joined in the last hour (the count only: the owner's "Count only", 8 Dec). Running: the
// lobby's or the room's clock while the socket speaks (held and dimmed when it is cut off, F90's lobby clock), the phase
// chip and "N bidding" — signed in only (no live clock for guests: they have no socket) — the date, then Last taps for
// a joined player (the room's newest bids, handles only). A phase change is announced, nothing else.
import type { Schemas } from "@drop/api";
import { formatCountdown, remainingMs, serverNowMs } from "@drop/core-ts";
import { useDateLine, useT } from "@drop/i18n";
import type { LiveDrop } from "@drop/live";
import { useNow, useNowSelect } from "@drop/ui";
import { Avatar, PhaseLabel } from "@drop/ui/kit";
import { memo, useState } from "react";
import { cardPhase, type CardPhase } from "../../drops/live-clock";
import { useShowsCount } from "../../home/launch-mode";
import { joinedLastHour, type Display } from "../content";
import { split } from "../countdown-words";
import { lastTaps } from "./last-taps";
import styles from "./desktop.module.css";

/**
 * A running drop's clock as the phone's lobby clock reads it: ticking only while the socket speaks; cut off or silent,
 * the last value and phase it showed, held (and `stale`) until the server's fresh answer. `ms` is null before there is
 * anything to count.
 */
export function useLiveClock(live: LiveDrop): {
  ms: number | null;
  stale: boolean;
  phase: CardPhase | null;
} {
  const clientNowMs = useNow();
  const phase = cardPhase(live);
  const speaking = live.connection === "live";
  const [wasSpeaking, setWasSpeaking] = useState(speaking);
  const [held, setHeld] = useState<{ ms: number; phase: CardPhase | null } | null>(null);
  // State adjusted while rendering, only when the connection changes, from the server's last state.
  if (speaking !== wasSpeaking) {
    setWasSpeaking(speaking);
    const ms = speaking || clientNowMs === null ? null : live.remainingMs(clientNowMs);
    setHeld(ms === null ? null : { ms, phase });
  }
  const ms = speaking
    ? clientNowMs === null
      ? null
      : live.remainingMs(clientNowMs)
    : (held?.ms ?? null);
  return {
    ms,
    stale: held !== null || live.connection === "stale" || live.connection === "offline",
    phase: held === null ? phase : held.phase,
  };
}

const UNITS = ["unitDays", "unitHrs", "unitMin", "unitSec"] as const;

/** The four boxes, days to seconds, on the server's clock: a `timer` named in words, never announced. */
const StartBoxes = memo(function StartBoxes({
  startAt,
  serverOffsetMs,
}: {
  startAt: string;
  serverOffsetMs: number | null;
}) {
  const common = useT("common");
  // The whole seconds left: the boxes re-render once a second, on the shared ticker.
  const seconds = useNowSelect(250, (clientNowMs) =>
    clientNowMs === null
      ? null
      : Math.ceil(
          remainingMs({
            deadlineMs: Date.parse(startAt),
            clientNowMs,
            serverOffsetMs: serverOffsetMs ?? 0,
          }) / 1000,
        ),
  );
  const parts = seconds === null ? null : split(seconds * 1000);
  const values = parts ? [parts.days, parts.hours, parts.minutes, parts.seconds] : null;
  const label =
    values === null
      ? undefined
      : UNITS.map((unit, i) => ({ unit, value: values[i] ?? 0 }))
          .filter(({ unit, value }) => unit !== "unitDays" || value !== 0)
          .map(({ unit, value }) => `${value} ${common(unit)}`)
          .join(" ");
  return (
    <div
      role="timer"
      aria-live="off"
      aria-label={label}
      data-countdown={values === null ? "placeholder" : undefined}
      className={styles.boxes}
    >
      {UNITS.map((unit, i) => (
        <span key={unit} aria-hidden="true" data-unit={unit} className={styles.box}>
          <b data-digits className={styles.boxValue}>
            {values === null ? "––" : String(values[i]).padStart(2, "0")}
          </b>
          <span className={styles.boxUnit}>{common(unit)}</span>
        </span>
      ))}
    </div>
  );
});

/** The big red clock and the phase chip (signed in, a running drop). */
function LiveClock({ live, count }: { live: LiveDrop; count: number | null }) {
  const common = useT("common");
  const home = useT("home");
  const clock = useLiveClock(live);
  return (
    <div className={styles.liveRow}>
      <div>
        <span className={styles.label}>{common("liveClock")}</span>
        <b
          role="timer"
          aria-live="off"
          data-testid="live-clock"
          data-stale={clock.stale ? "" : undefined}
          className={styles.liveClock}
        >
          {clock.ms === null ? "–:––" : formatCountdown(clock.ms)}
        </b>
      </div>
      <div className={styles.liveRight}>
        {clock.phase ? <PhaseLabel {...clock.phase} /> : null}
        {count !== null ? (
          <p className={`${styles.meta} ${styles.bidding}`}>
            <b>{home("bidding", { count })}</b>
          </p>
        ) : null}
      </div>
      {/* Only a phase change is read out: the clock never is. */}
      <p role="status" className="sr-only">
        {clock.phase && !clock.stale ? <PhaseLabel {...clock.phase} look="line" /> : null}
      </p>
    </div>
  );
}

/** Last taps: the room's newest three bids for a joined player, handles only, ages on the server's clock. */
function LastTaps({ live, ownHandle }: { live: LiveDrop; ownHandle: string | null }) {
  const t = useT("dropMore");
  const clientNowMs = useNow(1000);
  const rows = live.snapshot?.recentBids;
  if (!rows || rows.length === 0 || clientNowMs === null) return null;
  const now = serverNowMs({ clientNowMs, serverOffsetMs: live.serverOffsetMs ?? 0 });
  const taps = lastTaps(rows, ownHandle, now);
  return (
    <div data-testid="last-taps">
      <p className={`${styles.label} ${styles.tapsTitle}`}>{t("lastTaps")}</p>
      <ul>
        {taps.map((tap) => (
          <li key={tap.seq} className={styles.tap}>
            <Avatar nickname={tap.handle} size="sm" />
            <span className={styles.tapText}>
              <b>
                {tap.handle}
                {tap.you ? ` ${t("you")}` : ""}
              </b>{" "}
              <span>{t("tapped")}</span>
            </span>
            <span className={styles.ago}>
              {tap.ago.unit === "s" ? t("agoS", { s: tap.ago.n }) : t("agoM", { m: tap.ago.n })}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function WhenBox({
  drop,
  live,
  signedIn,
  display,
  ownHandle,
  nowMs,
}: {
  drop: Schemas["DropDetail"];
  live: LiveDrop;
  signedIn: boolean;
  /** `/config`'s display (launch mode), or its rule until `/config` answers. */
  display: Display;
  /** `Me.handle`: "(you)" on the user's own taps. */
  ownHandle: string | null;
  /** The server's now on the 1 s tick (Detail's), for the dates. */
  nowMs: number;
}) {
  const t = useT("dropDetail");
  const dateLine = useDateLine();
  const shows = useShowsCount();
  const running = drop.status === "LIVE" || drop.status === "PAUSED";
  const upcoming = drop.status === "SCHEDULED" || drop.status === "DRAFT";
  const registeredCount =
    live.lobby?.registeredCount ?? live.snapshot?.registeredCount ?? drop.registeredCount;
  const joined = joinedLastHour(drop, registeredCount, display);
  const date = (
    <p className={`${styles.date} ${running ? styles.liveDate : ""}`}>
      {dateLine(drop.startAt, nowMs, { ethiopian: true })}
    </p>
  );
  // The players as the phone's when card shows them (its launch-mode question is the owner's, BACKLOG §2).
  const players = (
    <span className={styles.meta}>
      <b>{t("players", { count: registeredCount })}</b>
    </span>
  );

  if (running && signedIn) {
    // The room's view for a joined player (its feed), the lobby's for anyone else signed in.
    const inRoom = live.mode === "room" && drop.isRegistered === true;
    return (
      <section className={styles.when} data-testid="when">
        <LiveClock live={live} count={shows(registeredCount, drop.status) ? registeredCount : null} />
        {date}
        {inRoom ? <LastTaps live={live} ownHandle={ownHandle} /> : null}
      </section>
    );
  }
  return (
    <section className={styles.when} data-testid="when">
      <div className={styles.whenHead}>
        <span className={styles.label}>{upcoming ? t("startsIn") : null}</span>
        {players}
      </div>
      {upcoming ? <StartBoxes startAt={drop.startAt} serverOffsetMs={live.serverOffsetMs} /> : null}
      {date}
      {upcoming && drop.postponedFromStartAt && !drop.isRegistered ? (
        <p className={styles.moved} data-testid="moved">
          {t("movedOpen", { when: dateLine(drop.startAt, nowMs) })}
        </p>
      ) : null}
      {upcoming && joined !== null ? (
        <p data-testid="joined" className={styles.joinedLine}>
          {t("joinedHour", { count: joined })}
        </p>
      ) : null}
    </section>
  );
}
