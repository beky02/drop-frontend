"use client";

// The waiting room on desktop (F107; the owner's board "Desktop · Waiting room · 4 min to go", 1440 px; from 1024 px), in
// the shell's desktop chrome (Drops the top bar's section). Left, the stage card: You're in, Sound on/off (the device's
// preference, the live room's tones), the photo, "Starts in" and the big countdown (core-ts on the pong offset, the shared
// ticker), the name, the price and the counts, and the keep-open line. Right: Before it starts (the entry paid and the
// cover line, `readiness`), What your bids cost (the first fee, the most the drop can cost: rule 7, and the ladder), How
// the clock works (the drop's own phases), Practice while you wait and Leave. Every value comes from WaitingRoom, the same
// the phone body gets: the gate, the socket and the reads stay above the switch, so this chunk never delays the move to
// the live room. Nothing here charges.
import type { Schemas } from "@drop/api";
import type { PhaseKind } from "@drop/core-ts";
import { useFormatEtb, useT } from "@drop/i18n";
import { CheckIcon, noBreak } from "@drop/ui";
import { Button, Photo, safePhoto } from "@drop/ui/kit";
import { memo, type ReactNode } from "react";
import { ShellLink } from "../../../shell/shell-link";
import { WRAP } from "../../../shell/desktop/skeleton-shapes";
import { useDevicePrefs } from "../../../state/device-prefs";
import { joinedLastHour, type Display } from "../../drop/content";
import { isFreeEntry } from "../../join/entry-label";
import { RoomBoundary } from "../../live/room-boundary";
import type { UserState } from "../../live/user-state";
import type { CoverState } from "../components/get-ready";
import { useToStart } from "../components/start-boxes";
import { coverOf, type Rules } from "../cover";
import { clockSteps, type StepTone } from "./clock-steps";
import { WAIT_BOX } from "./wait-skeleton";
import styles from "./desktop.module.css";

export interface DesktopWaitProps {
  drop: Schemas["DropDetail"];
  /** The start: the snapshot's, a postpone's, else REST's (WaitingRoom's rule). */
  startAt: string;
  /** Players in (the snapshot's `registeredCount`, else REST's). */
  count: number;
  serverOffsetMs: number | null;
  /** Offline, or the socket quiet or cut off: the countdown dims (it keeps counting on the server's time). */
  stale: boolean;
  /** The snapshot's rules, else REST's: the ladder, the entry fee, the most the drop can cost and the phases. */
  rules: Rules & { phases: readonly { resetS: number; kind?: PhaseKind | null }[] };
  maxBids: number | undefined;
  /** What the entry cost this user (`you`, else MyDropState), or null while unknown. */
  entryPaidSantim: number | null;
  user: UserState | null;
  userFailed: boolean;
  onUserRetry: () => void;
  userRetrying: boolean;
  /** Opens the top-up sheet for what is missing; null while top-ups are off (phase 1, `flags.topup`). */
  onTopUp: ((neededSantim: number) => void) | null;
  /** `/config`'s display (launch mode), or its rule until `/config` answers: the counts' rule. */
  display: Display;
  /** The offline sign and the moved banner, the phone's own, above the stage. */
  notices: ReactNode;
}

export function DesktopWait(props: DesktopWaitProps) {
  const t = useT("waitingRoom");
  return (
    <main data-desktop-wait="" className={WAIT_BOX.page}>
      <h1 className="sr-only">{t("title")}</h1>
      <div className={`${WRAP} ${WAIT_BOX.columns}`}>
        <div className={WAIT_BOX.main}>
          {props.notices}
          <Stage {...props} />
        </div>
        <aside className={WAIT_BOX.aside}>
          {/* The cover line runs `readiness`: numbers outside the contract cost this card, never the countdown. */}
          <RoomBoundary>
            <Before {...props} />
          </RoomBoundary>
          <Costs rules={props.rules} maxBids={props.maxBids} />
          <Clock phases={props.rules.phases} />
          <Ways />
        </aside>
      </div>
    </main>
  );
}

function SpeakerIcon({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.speaker}>
      <path d="M4 9h4l5-4v14l-5-4H4z" />
      {on ? <path d="M17 9a4 4 0 0 1 0 6" /> : <path d="M17 9l5 6m0-6l-5 6" />}
    </svg>
  );
}

/** Sound on/off: the device's preference Me's "Sound effects" writes, which the live room's tones follow. */
function SoundToggle() {
  const t = useT("wait");
  const sound = useDevicePrefs((prefs) => prefs.sound);
  const setSound = useDevicePrefs((prefs) => prefs.setSound);
  return (
    <button
      type="button"
      role="switch"
      aria-checked={sound}
      data-sound={sound ? "on" : "off"}
      onClick={() => setSound(!sound)}
      className={`${styles.sound} focus-ring`}
    >
      <SpeakerIcon on={sound} />
      {sound ? t("desk.soundOn") : t("desk.soundOff")}
    </button>
  );
}

/**
 * The big countdown: core-ts's time to the start on the server's offset (`useToStart`, the shared 250 ms ticker), "4:12"
 * under an hour, "h:mm:ss" from an hour, the days above from one day. Its own component, so the tick re-renders only it.
 * Before the socket's first pong: a quiet "Connecting…" in the clock's line, never device time and never a giant "–:––"
 * (F107b, Answered 5).
 */
function BigClock({
  startAt,
  serverOffsetMs,
  stale,
}: {
  startAt: string;
  serverOffsetMs: number | null;
  stale: boolean;
}) {
  const wait = useT("wait");
  const common = useT("common");
  const left = useToStart(startAt, serverOffsetMs);
  const clock = left?.clock ?? null;
  const [sec, min, hrs] = clock?.split(":").reverse() ?? [];
  if (clock === null) {
    return (
      <div role="status" data-clock="placeholder" className={styles.clockBox}>
        <span className={styles.connecting}>{wait("connecting")}</span>
      </div>
    );
  }
  const parts: [`unit${"Days" | "Hrs" | "Min" | "Sec"}`, string | undefined][] = [
    ["unitDays", left && left.days > 0 ? String(left.days) : undefined],
    ["unitHrs", hrs],
    ["unitMin", min],
    ["unitSec", sec],
  ];
  const label = parts
    .filter(([, value]) => value !== undefined)
    .map(([unit, value]) => `${Number(value)} ${common(unit)}`)
    .join(" ");
  return (
    <div
      role="timer"
      aria-live="off"
      aria-label={label}
      data-clock={clock}
      data-stale={stale ? "" : undefined}
      className={styles.clockBox}
    >
      {left && left.days > 0 ? (
        <span aria-hidden="true" data-days="" className={styles.days}>
          {wait("days", { days: left.days })}
        </span>
      ) : null}
      <span
        aria-hidden="true"
        className={`${styles.clock} ${clock.length > 5 ? styles.clockLong : ""} ${stale ? styles.stale : ""}`}
      >
        {clock}
      </span>
    </div>
  );
}

/** The players in and how many joined in the last hour: each only while launch mode lets it show (the contract's rule). */
function useCounts(drop: Schemas["DropDetail"], count: number, display: Display): string | null {
  const t = useT("wait");
  const parts: string[] = [];
  const hidden = display.launchMode && count < display.minPlayersToShow;
  if (!hidden && count > 0) parts.push(t("desk.players", { people: count }));
  const joined = joinedLastHour(drop, count, display);
  if (joined !== null) parts.push(t("desk.joinedHour", { count: joined }));
  return parts.length > 0 ? parts.join(" · ") : null;
}

function Stage({
  drop,
  startAt,
  count,
  serverOffsetMs,
  stale,
  display,
}: Pick<DesktopWaitProps, "drop" | "startAt" | "count" | "serverOffsetMs" | "stale" | "display">) {
  const t = useT("waitingRoom");
  const home = useT("home");
  const wait = useT("wait");
  const etb = useFormatEtb();
  const url = drop.product.imageMedium ?? drop.product.image;
  const photo = url ? safePhoto(url) : null;
  const counts = useCounts(drop, count, display);
  const price = drop.product.referencePriceSantim;
  return (
    <section aria-labelledby="starts-in" className={styles.stageCard}>
      <div className={styles.stage}>
        <span className={styles.inChip}>
          <CheckIcon className={styles.chipCheck} aria-hidden="true" />
          {home("youreIn")}
        </span>
        <SoundToggle />
        {photo ? (
          <Photo
            src={photo}
            alt=""
            decoding="async"
            referrerPolicy="no-referrer"
            className={styles.photo}
          />
        ) : null}
        <div className={styles.startsIn}>
          <h2 id="starts-in" className={styles.startsLabel}>
            {t("startsIn")}
          </h2>
          <BigClock startAt={startAt} serverOffsetMs={serverOffsetMs} stale={stale} />
        </div>
      </div>
      <div className={styles.infoRow}>
        <div className={styles.names}>
          <p className={styles.name}>{drop.product.name}</p>
          {counts ? (
            <p data-counts="" className={styles.counts}>
              {counts}
            </p>
          ) : null}
        </div>
        {/* No price without the server's: never an ETB 0 it didn't send (as the phone's prize card). */}
        {price != null ? <b className={styles.price}>{noBreak(etb(price))}</b> : null}
      </div>
      <p className={styles.keep}>{wait("desk.keep")}</p>
    </section>
  );
}

type Tone = "ok" | "warn" | "info";

function Row({
  id,
  tone,
  children,
  extra,
}: {
  id: string;
  tone: Tone;
  children: ReactNode;
  extra?: ReactNode;
}) {
  return (
    <li data-row={id} data-tone={tone} className={styles.row}>
      <span aria-hidden="true" className={`${styles.dot} ${styles[tone]}`}>
        {tone === "ok" ? <CheckIcon className={styles.dotCheck} /> : tone === "warn" ? "!" : null}
      </span>
      <span className={styles.rowText}>{children}</span>
      {extra}
    </li>
  );
}

/** Before it starts: the entry paid and what the balance covers (no reminder line: the spec; no top-up in phase 1). */
function Before({
  entryPaidSantim,
  user,
  userFailed,
  onUserRetry,
  userRetrying,
  rules,
  maxBids,
  onTopUp,
}: DesktopWaitProps) {
  const t = useT("waitingRoom");
  const wait = useT("wait");
  const common = useT("common");
  const formatEtb = useFormatEtb();
  const etb = (santim: number) => noBreak(formatEtb(santim));
  const cover: CoverState | null = coverOf({
    user,
    userFailed,
    onUserRetry,
    userRetrying,
    rules,
    maxBids,
  });
  let coverRow: ReactNode = null;
  let topUp: ReactNode = null;
  if (cover?.kind === "known") {
    const { ready } = cover;
    const short = ready.covered < ready.total;
    coverRow = (
      <>
        <Row id="cover" tone={short ? "warn" : "ok"}>
          {t("c.1", {
            balance: etb(ready.balanceSantim),
            covered: ready.covered,
            maxBids: ready.total,
          })}
        </Row>
        {/* Phase 1 (no top-ups): when the balance covers no bid at all, how to get more (the owner's answer 3). */}
        {ready.covered === 0 && !onTopUp ? (
          <li data-demo-low="" className={styles.demoLow}>
            {t("demoLow")}
          </li>
        ) : null}
      </>
    );
    if (short && onTopUp) {
      topUp = (
        <button
          type="button"
          onClick={() => onTopUp(ready.neededSantim)}
          className={`${styles.topUp} focus-ring`}
        >
          {t("topup")}
          <span aria-hidden="true">&nbsp;›</span>
        </button>
      );
    }
  } else if (cover?.kind === "checking") {
    coverRow = (
      <Row id="cover" tone="info">
        {wait("readyChecking")}
      </Row>
    );
  } else if (cover?.kind === "failed") {
    coverRow = (
      <Row
        id="cover"
        tone="warn"
        extra={
          <Button variant="link" onClick={cover.onRetry} loading={cover.retrying}>
            {common("tryAgain")}
          </Button>
        }
      >
        {wait("readyError")}
      </Row>
    );
  }
  return (
    <section data-before="" aria-labelledby="before-title" className={styles.card}>
      {/* Focusable: the top-up sheet hands focus back here once the line it opened from is gone (F07b A1). */}
      <h2 id="before-title" tabIndex={-1} className={styles.cardTitle}>
        {wait("desk.beforeT")}
      </h2>
      {/* Read out when a line changes (a new balance, the answer after "Checking…"). */}
      <div role="status">
        <ul className={styles.rows}>
          {entryPaidSantim !== null ? (
            <Row id="entry" tone="ok">
              {isFreeEntry(entryPaidSantim)
                ? t("entryFree")
                : t("c.0", { entry: etb(entryPaidSantim) })}
            </Row>
          ) : null}
          {coverRow}
        </ul>
      </div>
      {topUp}
    </section>
  );
}

/**
 * What your bids cost (rule 7: the most the drop can cost, before the first bid): the first fee and `maxSpendSantim`,
 * then the ladder as chips (the user's `maxBids` fees). All the server's, formatted here.
 */
const Costs = memo(function Costs({
  rules,
  maxBids,
}: {
  rules: Rules;
  maxBids: number | undefined;
}) {
  const wait = useT("wait");
  const formatEtb = useFormatEtb();
  const etb = (santim: number) => noBreak(formatEtb(santim));
  const ladder = rules.ladderSantim.slice(0, maxBids ?? rules.ladderSantim.length);
  const first = ladder[0];
  return (
    <section data-costs="" aria-labelledby="costs-title" className={styles.card}>
      <h2 id="costs-title" className={styles.cardTitle}>
        {wait("desk.priceT")}
      </h2>
      {first !== undefined ? (
        <p data-max-spend="" className={styles.cardSub}>
          {wait("desk.priceSub", { firstBid: etb(first), maxSpend: etb(rules.maxSpendSantim) })}
        </p>
      ) : null}
      <ul data-ladder="" className={styles.chips}>
        {ladder.map((fee, index) => (
          <li key={index} className={styles.chip}>
            {etb(fee)}
          </li>
        ))}
      </ul>
    </section>
  );
});

const TONE_CLASS: Record<StepTone, string | undefined> = {
  grey: styles.grey,
  amber: styles.amber,
  red: styles.red,
};

/** How the clock works: one row per phase of this drop, its reset and the board's words (clock-steps.ts). */
const Clock = memo(function Clock({
  phases,
}: {
  phases: readonly { resetS: number; kind?: PhaseKind | null }[];
}) {
  const wait = useT("wait");
  const steps = clockSteps(phases);
  if (steps.length === 0) return null;
  return (
    <section data-clock-steps="" aria-labelledby="clock-title" className={styles.card}>
      <h2 id="clock-title" className={styles.cardTitle}>
        {wait("desk.clockT")}
      </h2>
      <ul className={styles.steps}>
        {steps.map((step, index) => (
          <li key={index} data-tone={step.tone} className={styles.step}>
            <span aria-hidden="true" className={`${styles.stepDot} ${TONE_CLASS[step.tone]}`} />
            {/* The sentence says the time again: read once. */}
            <b aria-hidden="true" className={styles.stepTime}>
              {step.time}
            </b>{" "}
            <span className={styles.stepText}>
              {wait(`desk.${step.word}`, { time: step.time })}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
});

function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.play}>
      <path d="M8 5.5v13l11-6.5z" />
    </svg>
  );
}

/** Practice while you wait (the practice drop) and Leave (the board's: back to Drops). */
function Ways() {
  const wait = useT("wait");
  return (
    <>
      <ShellLink href="/practice/" className={`${styles.practice} focus-ring`}>
        <PlayIcon />
        {wait("desk.practice")}
      </ShellLink>
      <ShellLink href="/drops/" data-leave="" className={`${styles.leave} focus-ring`}>
        {wait("desk.leave")}
      </ShellLink>
    </>
  );
}
