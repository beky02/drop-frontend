"use client";

// Next up's wide card on the desktop Home (F97 plan D4: the owner's board "Desktop · Home · Next up: outbid"): the 300 ×
// 200 picture with its pill and its clock or countdown; NEXT UP, the step's title and its lines (live: the spend bar and
// line); the page's one strong button with, while outbid, "Open the live room" under it. Each state's numbers are the
// phone card's own (next-up-card.tsx: `useLiveStep`, `useJoinLabel`, the server-offset countdowns), so the two cards
// never disagree; only the layout differs. Every amount is the server's (CLAUDE.md rules 2, 3, 7). Bid back opens the
// live room: no bid from Home and no sheet (rule 7, O38).
import { formatCountdown } from "@drop/core-ts";
import { useFormatEtb, useT } from "@drop/i18n";
import type { LiveDrop } from "@drop/live";
import { NO_TIME, noBreak } from "@drop/ui";
import { CounterBoxes, StatusPill, TrophyIcon, isFinalPhase } from "@drop/ui/kit";
import { useEffect, useId, type CSSProperties, type ReactNode, type Ref } from "react";
import { ShellLink } from "../../../shell/shell-link";
import { cardHref } from "../../drops/drop-card-action";
import { useEndedInCache } from "../../drops/ended-drop";
import { useCardClock, useFollowedDrop } from "../../drops/live-clock";
import { JoinedTag, Stage } from "../card-parts";
import { useShowsCount } from "../launch-mode";
import type { NextUpCardProps } from "../next-up/next-up";
import {
  PHASE_WORD,
  amountOnly,
  path,
  useJoinLabel,
  useLiveStep,
  useStartRemaining,
  useWhen,
  type JoinStep,
  type LiveStep,
} from "../next-up/next-up-card";
import type { NextUp } from "../next-up/pick";
import styles from "./desktop.module.css";

type Tone = "red" | "green" | null;

const TONE: Record<Exclude<Tone, null>, string> = {
  red: styles.nuRed!,
  green: styles.nuGreen!,
};

/** The spend bar's fill: `spent / max`, 0 to 1, as a width (an element drawn after the reads only: no exported HTML). */
const fillOf = (share: number): CSSProperties => ({
  width: `${Math.round(Math.min(1, Math.max(0, share)) * 1000) / 10}%`,
});

/** The card: the picture | NEXT UP, the title, its lines, the bar and the foot | the button and its link. */
function WideFrame({
  state,
  refFor,
  picture,
  title,
  tone = null,
  lines,
  share,
  foot,
  action,
  link,
}: {
  state: string;
  refFor?: Ref<HTMLElement>;
  picture: ReactNode;
  title: string;
  tone?: Tone;
  lines: ReactNode;
  /** The spend bar's fill (live steps), else no bar. */
  share?: number;
  foot?: ReactNode;
  /** The page's one strong button; none while the drop's join is closed (a pause). */
  action: { label: string; href: `/${string}` } | null;
  /** The text link under it (outbid: Open the live room). */
  link?: { label: string; href: `/${string}` };
}) {
  const t = useT("home");
  const titleId = useId();
  return (
    <article ref={refFor} aria-labelledby={titleId} data-card={state} className={styles.nuCard}>
      {picture}
      <div className={styles.nuBody}>
        {/* The section's heading (the page's h1, then this h2, then the step's title), as the phone's card. */}
        <h2 className={styles.nuEyebrow}>{t("nextUp")}</h2>
        <h3 id={titleId} className={`${styles.nuTitle} ${tone ? TONE[tone] : ""}`}>
          {title}
        </h3>
        {lines}
        {share === undefined ? null : (
          <div aria-hidden="true" className={styles.nuTrack}>
            <div className={styles.nuFill} style={fillOf(share)} />
          </div>
        )}
        {foot ? <p className={styles.nuFoot}>{foot}</p> : null}
      </div>
      {action || link ? (
        <div className={styles.nuSide}>
          {action ? (
            <ShellLink href={action.href} className={`${styles.nuCta} focus-ring`}>
              {action.label}
            </ShellLink>
          ) : null}
          {link ? (
            <ShellLink href={link.href} className={`${styles.nuLink} rounded-xs focus-ring`}>
              {link.label}
            </ShellLink>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}

/** The 300 × 200 picture: the product on its stage, the pill top left, the capsule at the foot. */
function Picture({
  imageUrl,
  pill,
  capsule,
  children,
}: {
  imageUrl: string | null | undefined;
  pill?: ReactNode;
  capsule?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <Stage imageUrl={imageUrl} priority className={styles.nuStage!}>
      {children}
      {pill ? <span className={styles.nuPill}>{pill}</span> : null}
      {capsule ? <span className={styles.nuCapsule}>{capsule}</span> : null}
    </Stage>
  );
}

/** The capsule's label ("Live clock", "Starts in"). */
function CapsuleLabel({ children }: { children: ReactNode }) {
  return <span className={styles.nuCapsuleLabel}>{children}</span>;
}

/**
 * The live clock in the capsule, its own leaf (only it re-renders on each tick): indigo, red in FINAL and LAST only
 * (design-spec §2.5, which wins over the board's red while outbid; review D1); frozen and dimmed when the drop isn't
 * followed or its socket is silent (TDD §9); "–:––" before any value.
 */
function LiveDigits({
  dropId,
  live,
  followed,
}: {
  dropId: string;
  live: LiveDrop;
  followed: boolean;
}) {
  const { remainingMs, stale, phase } = useCardClock(dropId, live, followed);
  const final = phase !== null && isFinalPhase(phase.phaseKind);
  return (
    <b
      data-digits
      data-stale={stale || undefined}
      data-final={final || undefined}
      className={`${styles.nuDigits} ${stale ? styles.nuStale : final ? styles.nuRed : ""}`}
    >
      {remainingMs === null ? NO_TIME : formatCountdown(remainingMs)}
    </b>
  );
}

/** "Hot · each bid puts the clock back to 1:00", its own leaf; red in the final phases (the phone's rule). */
function PhaseLine({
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
  const { phase } = useCardClock(dropId, live, followed);
  if (!phase) return null;
  return (
    <p
      data-phase={phase.phaseKind}
      className={`${styles.nuLine} ${isFinalPhase(phase.phaseKind) ? styles.nuRed : ""}`}
    >
      {t("nuPhase", {
        phase: common(PHASE_WORD[phase.phaseKind]),
        time: formatCountdown(phase.resetS * 1000),
      })}
    </p>
  );
}

/** "Samsung Galaxy A17 · 1,284 bidding" (the name alone when launch mode hides the count). */
function NameLine({ name, count }: { name: string; count: string | null }) {
  return (
    <p className={styles.nuName}>
      {name}
      {count ? (
        <>
          <span aria-hidden="true"> · </span>
          {count}
        </>
      ) : null}
    </p>
  );
}

/** Outbid (the board) or leading: the room's numbers when it has spoken, the row's until then (`useLiveStep`). */
function LiveStepCard({ pick, listSettled }: { pick: LiveStep; listSettled: boolean }) {
  const t = useT("home");
  const common = useT("common");
  const etb = useFormatEtb();
  const { row } = pick;
  const { ref, live, followed, outbid, leader, count, feeSantim, mine, maxSpend, href } =
    useLiveStep(pick, listSettled);
  return (
    <WideFrame
      state={outbid ? "next-outbid" : "next-leading"}
      refFor={ref}
      picture={
        <Picture
          imageUrl={row.product.imageSmall ?? row.product.image}
          pill={<StatusPill kind="live" />}
          capsule={
            <>
              <CapsuleLabel>{common("liveClock")}</CapsuleLabel>
              <LiveDigits dropId={row.dropId} live={live} followed={followed} />
            </>
          }
        />
      }
      title={outbid ? (leader ? t("nuOutbid", { handle: leader }) : t("mOutbid")) : t("mLead")}
      tone={outbid ? "red" : "green"}
      lines={
        <>
          <NameLine
            name={row.product.name}
            count={count === null ? null : t("bidding", { count })}
          />
          <PhaseLine dropId={row.dropId} live={live} followed={followed} />
        </>
      }
      share={maxSpend > 0 ? mine.spentSantim / maxSpend : 0}
      foot={t("nuSpend", {
        left: Math.max(0, mine.maxBids - mine.bidsUsed),
        maxBids: mine.maxBids,
        spent: noBreak(etb(mine.spentSantim)),
        maxSpend: amountOnly(etb(maxSpend)),
      })}
      action={{
        label: outbid ? t("nuBidBack", { fee: noBreak(etb(feeSantim)) }) : t("backLive"),
        href,
      }}
      link={outbid ? { label: t("nuOpenRoom"), href } : undefined}
    />
  );
}

/** A prize waiting on the winner: "You won!" (or "We couldn't reach you") and Claim your prize → the claim. */
function ClaimCard({ pick }: { pick: Extract<NextUp, { type: "claim" }> }) {
  const t = useT("home");
  const states = useT("states");
  const { claim } = pick;
  return (
    <WideFrame
      state="next-claim"
      picture={
        // `pendingClaim` carries no picture (and Home reads nothing more for one): the trophy on the stage.
        <Picture imageUrl={null}>
          <span className={styles.nuTrophy}>
            <TrophyIcon className="size-16" />
          </span>
        </Picture>
      }
      title={claim.status === "UNREACHABLE" ? states("urTitle") : t("nuWon")}
      lines={<NameLine name={claim.productName} count={null} />}
      action={{
        label: t("nuClaim"),
        href: path(
          cardHref("/claim", { id: claim.dropId, code: claim.code }) ?? "/me/drops/?tab=finished",
        ),
      }}
    />
  );
}

/** The countdown to the start in the capsule ("12:04"), its own leaf on the server's clock. */
function StartDigits({ startAt }: { startAt: string }) {
  const remaining = useStartRemaining(startAt);
  return (
    <b data-digits className={styles.nuDigits}>
      {remaining === null ? NO_TIME : formatCountdown(remaining)}
    </b>
  );
}

/** The 3-box counter to the start in the capsule (the short card's), its own leaf. */
function StartBoxes({ startAt }: { startAt: string }) {
  return <CounterBoxes remainingMs={useStartRemaining(startAt)} />;
}

/** A joined drop starting within 15 minutes: ✓ You're in, the countdown, and Go to waiting room. */
function WaitingCard({ pick }: { pick: Extract<NextUp, { type: "waiting" }> }) {
  const t = useT("home");
  const card = useT("dropCard");
  const { drop } = pick;
  const when = useWhen(drop.startAt);
  return (
    <WideFrame
      state="next-waiting"
      picture={
        <Picture
          imageUrl={drop.product.imageSmall ?? drop.product.imageMedium ?? drop.product.image}
          pill={<JoinedTag />}
          capsule={
            <>
              <CapsuleLabel>{card("startsIn")}</CapsuleLabel>
              <StartDigits startAt={drop.startAt} />
            </>
          }
        />
      }
      title={drop.product.name}
      lines={<p className={styles.nuLine}>{when}</p>}
      action={{
        label: t("nuToWaiting"),
        href: path(cardHref("/drop/wait", drop) ?? "/me/drops/"),
      }}
    />
  );
}

/** The next drop not joined, upcoming: UPCOMING, the 3-box counter, players and when, and Join · fee. */
function JoinUpcomingCard({ pick }: { pick: JoinStep }) {
  const card = useT("dropCard");
  const { drop } = pick;
  const when = useWhen(drop.startAt);
  const shows = useShowsCount();
  // Launch mode (F83 D4): a small count isn't drawn, never "0 players".
  const players = shows(drop.registeredCount, drop.status)
    ? card("players", { count: drop.registeredCount })
    : null;
  return (
    <WideFrame
      state="next-join"
      picture={
        <Picture
          imageUrl={drop.product.imageSmall ?? drop.product.imageMedium ?? drop.product.image}
          pill={<StatusPill kind="upcoming" />}
          capsule={
            <>
              <CapsuleLabel>{card("startsIn")}</CapsuleLabel>
              <StartBoxes startAt={drop.startAt} />
            </>
          }
        />
      }
      title={drop.product.name}
      lines={
        <p className={styles.nuLine}>
          {players ? (
            <>
              {players}
              <span aria-hidden="true"> · </span>
            </>
          ) : null}
          {when}
        </p>
      }
      action={{ label: useJoinLabel(pick), href: pick.href }}
    />
  );
}

/**
 * The next drop not joined, live: LIVE, the live clock and phase (through its slot), the bidding count, and Join live.
 * While the socket says its join is closed (a pause) the card stays without the button; only its end makes the section
 * skip it for good (the phone's rule).
 */
function JoinLiveCard({ pick, onSkip }: { pick: JoinStep; onSkip: (dropId: string) => void }) {
  const home = useT("home");
  const common = useT("common");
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
    <WideFrame
      state="next-join-live"
      refFor={ref}
      picture={
        <Picture
          imageUrl={drop.product.imageSmall ?? drop.product.imageMedium ?? drop.product.image}
          pill={<StatusPill kind="live" />}
          capsule={
            <>
              <CapsuleLabel>{common("liveClock")}</CapsuleLabel>
              <LiveDigits dropId={drop.id} live={live} followed={followed} />
            </>
          }
        />
      }
      title={drop.product.name}
      lines={
        <>
          {shows(count, "LIVE") ? (
            <p className={styles.nuName}>{home("bidding", { count })}</p>
          ) : null}
          <PhaseLine dropId={drop.id} live={live} followed={followed} />
        </>
      }
      action={joinClosed ? null : { label, href: pick.href }}
    />
  );
}

export function WideNextUpCard({ pick, listSettled, onSkip }: NextUpCardProps) {
  switch (pick.type) {
    // Keyed by drop, as the phone's: another drop's card is a new instance, outbid ⇄ leading on one drop in place.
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
