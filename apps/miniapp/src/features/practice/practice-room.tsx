"use client";

// B3b `/practice/live` (F35; A5Intro, A5Practice, A5Result): the live room's own pieces (RoomBar, LeaderBlock, BidFeed,
// BidBar) fed by the practice engine instead of the live socket. No money state at all: no balance, wallet chip, fee,
// spend line, top-up or limit; the banner says so on every screen of the round. Nothing is sent anywhere (rule 6).
import { remainingMs } from "@drop/core-ts";
import { useFormatEtb, useT } from "@drop/i18n";
import { YOU, type PracticeState } from "@drop/practice";
import { CheckIcon, ClockIcon } from "@drop/ui";
import { Banner, Button, Sheet } from "@drop/ui/kit";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { ShellLink } from "../../shell/shell-link";
import { BidBar } from "../live/components/bid-bar";
import { BidFeed, type FeedRow } from "../live/components/bid-feed";
import { LeaderBlock, type Leader } from "../live/components/leader-block";
import { RoomBar } from "../live/components/room-bar";
import type { RoomButton, RoomTone } from "../live/room-state";
import { markPracticeDone } from "./practice-done";
import { useHeldDefaultDrop } from "./practice-terms";
import { usePracticeRound, type PracticeView } from "./use-practice-round";

/** Where "Not now" and the intro's × go (the board's A2Home). */
const LEAVE_HREF = "/";

export function PracticeRoom({ seed }: { seed?: () => number }) {
  const view = usePracticeRound(seed);
  return view.state.status === "ended" ? (
    <PracticeResult won={view.state.won === true} onAgain={view.again} />
  ) : (
    <PracticeLive view={view} />
  );
}

/** What the user's own state makes of the button and the leader block's line (the real room's rules, no fee). */
function playerOf(
  state: PracticeState,
  maxBids: number,
): { button: RoomButton; tone: RoomTone | null } {
  // `feeSantim: 0` never shows: BidBar's `practice.bid` label replaces the fee's ("Bid · practice"), and the room's
  // tests fail on any "ETB" in a round.
  if (state.status === "intro")
    return { button: { state: "ready", feeSantim: 0, bidNumber: 1 }, tone: null };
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

function PracticeLive({ view }: { view: PracticeView }) {
  const t = useT("practice");
  const live = useT("live");
  const router = useRouter();
  const { state, now, maxBids } = view;
  const intro = state.status === "intro";
  const { button, tone } = playerOf(state, maxBids);
  const you = t("you");
  const bot = t("bot");

  const leader: Leader | null = state.leader
    ? state.leader.bot
      ? { handle: state.leader.by, phoneMask: null, you: false, note: bot }
      : { handle: YOU, phoneMask: null, you: true, name: you, note: null }
    : null;
  const rows: FeedRow[] = state.bids.map((bid, i) => ({
    seq: state.bids.length - i,
    handle: bid.by,
    at: new Date(bid.atMs).toISOString(),
    ...(bid.bot ? { note: bot } : { name: you, note: null }),
  }));
  const left =
    state.deadlineMs === null
      ? state.resetS * 1000
      : now === null
        ? null
        : remainingMs({ deadlineMs: state.deadlineMs, clientNowMs: now, serverOffsetMs: 0 });

  return (
    <main className="mx-auto flex h-dvh max-w-md flex-col bg-paper">
      <RoomBar
        registeredCount={view.botCount + 1}
        balanceSantim={null}
        low={false}
        topup={false}
        backHref="/practice/done/"
        sub={t("roomSub")}
        heading={t("introTitle")}
      />
      {/* Full width under the app bar, as the board draws it. */}
      <div className="shrink-0">
        <Banner tone="info" text={t("banner")} />
      </div>
      {/* Being outbid by a bot, read at once (the room's A3): an always-mounted region. */}
      <p className="sr-only" aria-live="assertive">
        {tone?.kind === "outbid" && state.leader ? live("outbid", { handle: state.leader.by }) : ""}
      </p>
      {/* Named for the page: the feed inside is its own "Latest bids" region (axe's landmark-unique). */}
      <div
        role="region"
        aria-label={t("introTitle")}
        tabIndex={0}
        className="flex min-h-0 flex-1 flex-col gap-s-4 overflow-y-auto px-page-x pt-s-4 pb-s-4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-indigo"
      >
        <LeaderBlock leader={leader} bidCount={state.bids.length} tone={tone} />
        {rows.length > 0 ? (
          <BidFeed rows={rows} myHandle={YOU} serverOffsetMs={0} logHref={null} />
        ) : null}
      </div>
      <BidBar
        remainingMs={left}
        stale={false}
        phaseKind={state.phaseKind ?? null}
        resetS={state.resetS}
        button={button}
        hint={null}
        spend={null}
        onBid={view.bid}
        practice={{
          // "Try a bid" only while a bid is on offer (not while leading, all used or over).
          status: button.state === "ready" || button.state === "back" ? t("status") : null,
          spend: t("spend", { left: state.myBidsLeft, maxBids }),
          bid: t("bid"),
          hint: t("hint"),
        }}
      />
      <Sheet
        open={intro}
        onClose={() => router.push(LEAVE_HREF)}
        title={t("introTitle")}
        footer={
          <div className="flex flex-col gap-s-2">
            <Button onClick={view.start}>{t("introGo")}</Button>
            <Button variant="quiet" href={LEAVE_HREF} Link={ShellLink}>
              {t("introNo")}
            </Button>
          </div>
        }
      >
        <p className="text-v2-para text-text">{t("introBody")}</p>
        <ul className="mt-s-5 flex flex-col rounded-box bg-paper px-s-5">
          {(["introFact1", "introFact2", "introFact3"] as const).map((key) => (
            <li
              key={key}
              className="flex min-h-11 items-center gap-s-3 border-b border-line text-body-s font-semibold text-text last:border-b-0"
            >
              <CheckIcon aria-hidden="true" className="size-4 shrink-0 text-green-text" />
              {t(key)}
            </li>
          ))}
        </ul>
      </Sheet>
    </main>
  );
}

/** The amount alone, after an amount that says ETB ("ETB 2–40"). */
const amountOnly = (formatted: string) => formatted.replace(/^ETB\s/, "");

/** A5Result's real-drop rows, from `/config`'s default drop when the app holds it (never a request, never a guess). */
function RealDrop() {
  const t = useT("practice");
  const formatEtb = useFormatEtb();
  const drop = useHeldDefaultDrop();
  if (!drop || drop.ladderSantim.length === 0) return null;
  const low = Math.min(...drop.ladderSantim);
  const high = Math.max(...drop.ladderSantim);
  const each = low === high ? formatEtb(low) : `${formatEtb(low)}–${amountOnly(formatEtb(high))}`;
  return (
    <dl className="rounded-v2-card bg-paper px-s-6 py-s-1 text-body-s tabular-nums">
      <div className="flex min-h-11 items-center justify-between gap-s-5 border-b border-line">
        <dt className="text-text-3">{t("realEntry")}</dt>
        <dd className="font-bold text-text">{formatEtb(drop.entryFeeSantim)}</dd>
      </div>
      <div className="flex min-h-11 items-center justify-between gap-s-5 border-b border-line">
        <dt className="text-text-3">{t("realBids")}</dt>
        <dd className="font-bold whitespace-nowrap text-text">{each}</dd>
      </div>
      <div className="flex min-h-11 items-center justify-between gap-s-5">
        <dt className="font-bold text-text">{t("realMax")}</dt>
        <dd className="font-bold text-text">{formatEtb(drop.maxSpendSantim)}</dd>
      </div>
    </dl>
  );
}

/** A5Result: the practice's end (won, or a bot's), with real drops' terms and the way to them, and another round. */
function PracticeResult({ won, onAgain }: { won: boolean; onAgain: () => void }) {
  const t = useT("practice");
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  // A round finished on this phone: Home's Get started ticks its practice step (the owner, 29 Nov 2026; F36).
  useEffect(() => markPracticeDone(), []);
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-s-6 bg-white px-page-x pt-s-6 pb-[calc(var(--spacing-s-7)+env(safe-area-inset-bottom))]">
      <span className="inline-flex h-7 items-center self-center rounded-pill bg-indigo-tint px-s-5 text-micro font-bold text-indigo-2">
        {t("resultTag")}
      </span>
      <span
        className={`flex size-20 items-center justify-center self-center rounded-pill ${won ? "bg-green-tint" : "bg-paper"}`}
      >
        {won ? (
          <CheckIcon aria-hidden="true" className="size-9.5 text-green-text" />
        ) : (
          <ClockIcon aria-hidden="true" className="size-9.5 text-text-2" />
        )}
      </span>
      <div className="flex flex-col gap-s-3 text-center">
        <h1 ref={heading} tabIndex={-1} className="text-h1 text-text focus:outline-none">
          {t(won ? "wonTitle" : "lostTitle")}
        </h1>
        <p className="text-v2-body text-text-2">{t(won ? "wonBody" : "lostBody")}</p>
      </div>
      <RealDrop />
      <div className="flex-1" />
      <Button href="/drops/" Link={ShellLink}>
        {t("seeDrops")}
      </Button>
      {/* The board's quiet text action (navy, not the link green), 48 px tall. */}
      <button
        type="button"
        onClick={onAgain}
        className="flex min-h-12 items-center self-center rounded-sm px-s-5 text-body-s font-bold text-text focus-ring"
      >
        {t("again")}
      </button>
    </main>
  );
}
