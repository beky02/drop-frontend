"use client";

// The desktop room's stage card (F106; DkLive): LIVE, "Live clock" and the big clock (core-ts on the shared ticker with
// the server's offset: rule 4; red digits and a pink stage only in FINAL and LAST, §2.5), the phase pill (the phone's
// phase line), who leads ("You're leading" with the mint ring once both server answers agree, rule 2), then the product
// line: the name, "Prize worth ETB X" and "N bidding · N bids so far" (the snapshot's counts).
import { formatCountdown } from "@drop/core-ts";
import { useFormatEtb, useT } from "@drop/i18n";
import type { LiveDrop } from "@drop/live";
import { noBreak } from "@drop/ui";
import { Avatar, Photo, StatusPill, isFinalPhase, safePhoto, type PhaseKind } from "@drop/ui/kit";
import { PULSE_MS } from "../components/bid-bar";
import type { Leader } from "../components/leader-block";
import { usePhaseText } from "../components/phase-line";
import { useRoomClock, type RoomModel } from "../use-room";
import styles from "./desktop.module.css";
import { ROOM_BOX } from "./room-skeleton";

/** The digits, ticking on the shared ticker: this re-renders on the tick, not the room. */
function StageClock({
  live,
  over,
  final,
  stale,
  paused,
}: {
  live: LiveDrop;
  over: boolean;
  final: boolean;
  stale: boolean;
  paused: boolean;
}) {
  const common = useT("common");
  const remainingMs = useRoomClock(live, over);
  // The last 10 s pulse (the phone's rule, boards.md §8), never under reduced motion, nor while stale or paused.
  const pulse =
    !stale && !paused && remainingMs !== null && remainingMs > 0 && remainingMs <= PULSE_MS;
  return (
    <div
      data-pulse={pulse || undefined}
      className={pulse ? "motion-safe:animate-clock-pulse" : undefined}
    >
      <p
        role="timer"
        aria-live="off"
        aria-label={common("clockLabel")}
        data-stale={stale || undefined}
        data-final={final || undefined}
        className={`${styles.digits} ${final ? styles.digitsFinal : ""}`}
      >
        {/* Before the first tick (no time to count from yet): the clock's place, never made-up digits. */}
        {remainingMs !== null ? <span data-digits>{formatCountdown(remainingMs)}</span> : " "}
      </p>
    </div>
  );
}

function PhasePill({ kind, resetS }: { kind: PhaseKind | null; resetS: number }) {
  const { text, red } = usePhaseText(kind, resetS);
  return (
    <span
      data-phase={kind ?? undefined}
      className={`${styles.phase} ${red ? styles.phaseFinal : ""}`}
    >
      {text}
    </span>
  );
}

/**
 * Who leads: "You're leading" with the mint ring only while the room says so (`leadingShown`: its leading tone); the
 * user's own lead otherwise (stale, paused, ended, or their bid before their `you`) as the phone's "You · Selam_42".
 */
function LeaderPill({
  leader,
  myHandle,
  leadingShown,
}: {
  leader: Leader;
  myHandle: string | null;
  leadingShown: boolean;
}) {
  const live = useT("live");
  const room = useT("liveRoom");
  const desk = useT("liveRoomEdgeCases");
  const mine = leader.you || (myHandle !== null && leader.handle === myHandle);
  const who = mine && leadingShown ? "you" : mine ? "me" : "other";
  return (
    <p data-leader={who} className={`${styles.leader} ${who === "you" ? styles.leaderYou : ""}`}>
      <Avatar nickname={leader.handle} size="lg" decorative />
      <span>
        {who === "you"
          ? live("leading")
          : who === "me"
            ? room("meName", { handle: leader.handle })
            : desk("leadOther", { handle: leader.handle })}
      </span>
    </p>
  );
}

export function Stage({ model }: { model: RoomModel }) {
  const common = useT("common");
  const desk = useT("liveRoomEdgeCases");
  const etb = useFormatEtb();
  const { live, snapshot, product, phaseKind, resetS, leader, over, off, prize } = model;
  const final = phaseKind !== null && isFinalPhase(phaseKind);
  const photo = product ? safePhoto(product.product.imageMedium ?? product.product.image) : null;
  return (
    <div className={ROOM_BOX.stageCard}>
      <div className={`${ROOM_BOX.stage} ${final ? styles.final : styles.hot}`}>
        <span className={styles.live}>
          <StatusPill kind="live" />
        </span>
        <div className={styles.stageInner}>
          {/* The product's photo, decorative: its name is under the stage. */}
          <div className={styles.photo}>{photo ? <Photo src={photo} alt="" /> : null}</div>
          <div className={styles.clockCol}>
            {/* "Live clock", shown; screen readers hear the timer's own name ("Time left"). */}
            <p aria-hidden="true" className={styles.clockLabel}>
              {common("liveClock")}
            </p>
            <StageClock
              live={live}
              over={over}
              final={final}
              stale={off}
              paused={snapshot.status === "PAUSED"}
            />
            {resetS !== null ? <PhasePill kind={phaseKind} resetS={resetS} /> : null}
            {leader ? (
              <LeaderPill
                leader={leader}
                myHandle={model.myHandle}
                leadingShown={model.leadingShown}
              />
            ) : null}
          </div>
        </div>
      </div>
      <div className={styles.productLine}>
        <span className={styles.productText}>
          {product ? <b className={styles.name}>{product.product.name}</b> : null}
          {prize !== null ? (
            <span className={styles.worth}>
              {common("prizeWorth")} {noBreak(etb(prize))}
            </span>
          ) : null}
        </span>
        <span data-count className={styles.bidding}>
          {desk("bidding", { count: snapshot.registeredCount, bids: snapshot.bidCount })}
        </span>
      </div>
    </div>
  );
}
