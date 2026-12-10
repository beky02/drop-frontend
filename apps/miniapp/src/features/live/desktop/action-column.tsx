"use client";

// The desktop room's action column (F106; DkLive): the state banner, the bid button (the price on its first line, rule
// 7; locked with its spinner until the 201/409, rule 2), Spent and Bids left with the progress bar, Your bids as the
// ladder grid, the charge note and Leave the live room. Every figure is the server's (room-state's spend, the user's
// state, the snapshot's ladder: rule 3, through `formatEtb`); nothing is summed here. The words and the lock are the
// phone's own (useBidLabel, useBidTap, useHintText, useToneText): no rule of the room lives in this layout.
import { useFormatEtb, useFormatNumber, useT } from "@drop/i18n";
import type { LiveDrop } from "@drop/live";
import { LockIcon, noBreak } from "@drop/ui";
import { isFinalPhase } from "@drop/ui/kit";
import { formatCountdown } from "@drop/core-ts";
import { useId, type ReactNode } from "react";
import { GenericError } from "../../../components/generic-error";
import { ShellLink } from "../../../shell/shell-link";
import { TodayLine, amountOnly, useHintText } from "../components/bid-bar";
import { useBidLabel, useBidTap, type Look } from "../components/bid-button";
import { useToneText } from "../components/leader-block";
import type { RoomButton, RoomHint, RoomSpend, RoomTone } from "../room-state";
import { useRoomClock, type Biddable, type RoomModel } from "../use-room";
import type { UserState } from "../user-state";
import styles from "./desktop.module.css";

type BannerLook = "red" | "green" | "amber" | "info" | "plain";

function Banner({
  tone,
  look,
  title,
  body,
}: {
  tone: RoomTone["kind"];
  look: BannerLook;
  title: string;
  body?: ReactNode;
}) {
  return (
    <div data-tone={tone} className={`${styles.banner} ${styles[look]}`}>
      <b className={styles.bannerT}>{title}</b>
      {body ? <span className={styles.bannerB}>{body}</span> : null}
    </div>
  );
}

/**
 * The whole seconds the clock's digits show (core-ts `formatCountdown`, read back), so "9 seconds left" never
 * disagrees with the 0:09 beside it.
 */
function shownSeconds(remainingMs: number): number {
  return formatCountdown(remainingMs)
    .split(":")
    .reduce((total, part) => total * 60 + Number(part), 0);
}

/** "Final phase · you're leading / 9 seconds left. Any new bid puts the clock back to 0:10." (ticks with the clock). */
function FinalLeadBanner({
  live,
  over,
  resetS,
}: {
  live: LiveDrop;
  over: boolean;
  resetS: number;
}) {
  const desk = useT("liveRoomEdgeCases");
  const remainingMs = useRoomClock(live, over);
  return (
    <Banner
      tone="leading"
      look="amber"
      title={desk("finT")}
      body={
        remainingMs === null
          ? null
          : desk("finB", {
              seconds: shownSeconds(remainingMs),
              time: formatCountdown(resetS * 1000),
            })
      }
    />
  );
}

/** The phone's tone lines the board has no banner for, in the column (plan D9): joined, demo-low, all used, a limit. */
function ToneLineBanner({ tone }: { tone: RoomTone }) {
  const text = useToneText(tone);
  if (text === null) return null;
  const look: BannerLook =
    tone.kind === "low" || tone.kind === "limit"
      ? "amber"
      : tone.kind === "joined"
        ? "info"
        : "plain";
  return <Banner tone={tone.kind} look={look} title={text} />;
}

function ToneBanner({ model }: { model: RoomModel }) {
  const live = useT("live");
  const room = useT("liveRoom");
  const desk = useT("liveRoomEdgeCases");
  const tone = model.player?.tone ?? null;
  if (tone === null) return null;
  switch (tone.kind) {
    case "outbid":
      return (
        <Banner
          tone="outbid"
          look="red"
          title={desk("outT", { handle: model.snapshot.leaderHandle ?? "" })}
          body={desk("outB")}
        />
      );
    case "leading": {
      // FINAL and LAST: the board's final banner, its seconds on the clock. Before: "If nobody bids before 0:00, you win."
      const final = model.phaseKind !== null && isFinalPhase(model.phaseKind);
      if (final && model.resetS !== null)
        return <FinalLeadBanner live={model.live} over={model.over} resetS={model.resetS} />;
      return <Banner tone="leading" look="green" title={live("leading")} body={room("lLead")} />;
    }
    default:
      return <ToneLineBanner tone={tone} />;
  }
}

const LOOKS: Record<Look, string> = {
  go: styles.go!,
  busy: styles.busy!,
  leading: styles.leading!,
  off: styles.offLook!,
};

function HintText({ hint }: { hint: RoomHint }) {
  return <>{useHintText(hint)}</>;
}

/**
 * The bid button on two lines: the phone's label and look for every state (the board's "Bid · ETB 10" while outbid too,
 * plan D6), and under it "Your 5th bid of 10", "Next bid: ETB 15, only if someone bids" while leading, or the phone's
 * hint line in the states that have one (placing, still checking, demo-low's balance, the max reached).
 */
function DeskBidButton({
  button,
  hint,
  maxBids,
  user,
  onBid,
  onTopup,
}: {
  button: RoomButton;
  hint: RoomHint | null;
  maxBids: number;
  user: UserState | null;
  onBid: (button: Biddable) => void;
  onTopup: ((amountSantim: number) => void) | undefined;
}) {
  const live = useT("live");
  const desk = useT("liveRoomEdgeCases");
  const etb = useFormatEtb();
  const fee = (santim: number) => noBreak(etb(santim));
  const { label, look, icon } = useBidLabel(button, undefined);
  const { tap, biddable, topup, busy } = useBidTap(button, onBid, onTopup);
  let sub: ReactNode = null;
  if (button.state === "ready" || button.state === "back")
    sub = desk("nth", { n: button.bidNumber, maxBids });
  else if (button.state === "leading")
    sub = user?.nextFeeSantim != null ? desk("leadNext", { fee: fee(user.nextFeeSantim) }) : null;
  else if (hint) sub = <HintText hint={hint} />;
  return (
    <button
      type="button"
      data-state={button.state}
      aria-disabled={biddable || topup ? undefined : true}
      aria-busy={busy || undefined}
      onClick={tap}
      className={`${styles.bid} ${LOOKS[look]} focus-ring`}
    >
      <span className={styles.bidLabel}>
        {/* The spinners only (placing, checking, syncing), already aria-hidden and unwrapped (a wrapper's box is
            outgrown by the turning icon): the board's leading button has no tick. */}
        {icon && look !== "leading" ? icon : null}
        <span>{button.state === "back" ? live("bid", { fee: fee(button.feeSantim) }) : label}</span>
      </span>
      {sub ? <span className={styles.bidSub}>{sub}</span> : null}
    </button>
  );
}

/** Spent "ETB 28 / of ETB 168" and Bids left "6 / 10", then the bar: the server's numbers, or their places. */
function Spend({ spend }: { spend: RoomSpend | null }) {
  const desk = useT("liveRoomEdgeCases");
  const etb = useFormatEtb();
  const num = useFormatNumber();
  const gap = <span aria-hidden="true" className={styles.tileGap} />;
  // The bar's width: Spent over the drop's max (both the server's), as a share of the bar. Display only.
  const share =
    spend && spend.maxSpendSantim > 0
      ? Math.min(100, Math.round((spend.spentSantim * 100) / spend.maxSpendSantim))
      : 0;
  return (
    <>
      <div className={styles.tiles}>
        <div data-tile="spent" className={styles.tile}>
          <span className={styles.tileL}>{desk("spentL")}</span>
          {spend ? <b className={styles.tileV}>{noBreak(etb(spend.spentSantim))}</b> : gap}
          {spend ? (
            <span className={styles.tileS}>
              {desk("of", { max: noBreak(etb(spend.maxSpendSantim)) })}
            </span>
          ) : null}
        </div>
        <div data-tile="left" className={styles.tile}>
          <span className={styles.tileL}>{desk("leftL")}</span>
          {spend ? <b className={styles.tileV}>{num(spend.bidsLeft)}</b> : gap}
          {spend ? (
            <span className={styles.tileS}>{desk("leftOf", { maxBids: num(spend.maxBids) })}</span>
          ) : null}
        </div>
      </div>
      <div aria-hidden="true" className={styles.progress}>
        <div data-progress={share} className={styles.fill} style={{ width: `${share}%` }} />
      </div>
    </>
  );
}

/**
 * Your bids: the drop's ladder up to the user's most bids, the paid ones "✓ fee", the next one outlined (only when the
 * server says there is one), the rest grey. The amounts as the board writes them, without "ETB" (the spend line's way).
 */
function Ladder({
  ladderSantim,
  maxBids,
  user,
}: {
  ladderSantim: readonly number[];
  maxBids: number;
  user: UserState | null;
}) {
  const desk = useT("liveRoomEdgeCases");
  const etb = useFormatEtb();
  const labelId = useId();
  const used = user?.bidsUsed ?? 0;
  const next = user?.nextBidNumber != null ? user.nextBidNumber - 1 : -1;
  return (
    <>
      <p id={labelId} className={styles.ladderL}>
        {desk("ladderL")}
      </p>
      <ol aria-labelledby={labelId} className={styles.ladder}>
        {ladderSantim.slice(0, maxBids).map((feeSantim, i) => {
          const amount = amountOnly(etb(feeSantim));
          const kind = i < used ? "paid" : i === next ? "next" : "rest";
          return (
            <li
              key={i}
              data-cell={kind}
              aria-current={kind === "next" ? "step" : undefined}
              className={`${styles.cell} ${styles[kind]}`}
            >
              {kind === "paid" ? `✓ ${amount}` : amount}
            </li>
          );
        })}
      </ol>
    </>
  );
}

export function ActionColumn({ model }: { model: RoomModel }) {
  const live = useT("live");
  const desk = useT("liveRoomEdgeCases");
  const { player, user, snapshot } = model;
  const button: RoomButton = player?.button ?? { state: "syncing" };
  const spend = player?.spend ?? null;
  const maxBids = spend?.maxBids ?? model.live.maxBids ?? snapshot.ladderSantim.length;
  return (
    <>
      <ToneBanner model={model} />
      {model.failed ? (
        <div className={styles.failed}>
          <GenericError onRetry={model.failed.retry} busy={model.failed.busy} />
        </div>
      ) : (
        <DeskBidButton
          button={button}
          hint={player?.hint ?? null}
          maxBids={maxBids}
          user={user}
          onBid={model.onBid}
          onTopup={model.topup ? (amount) => model.setTopupFor(amount) : undefined}
        />
      )}
      <Spend spend={spend} />
      {player?.today ? <TodayLine today={player.today} /> : null}
      {player?.limitsLink ? (
        <ShellLink href="/me/limits/" className={`${styles.leave} focus-ring`}>
          {live("dailyLink")}
        </ShellLink>
      ) : null}
      <Ladder ladderSantim={snapshot.ladderSantim} maxBids={maxBids} user={user} />
      <p className={styles.charge}>
        <LockIcon aria-hidden="true" className={styles.lock} />
        <span>{desk("charge")}</span>
      </p>
      <ShellLink href="/drops/" className={`${styles.leave} focus-ring`}>
        {desk("leave")}
      </ShellLink>
    </>
  );
}
