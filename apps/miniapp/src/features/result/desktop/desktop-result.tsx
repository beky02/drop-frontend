"use client";

// The result on desktop (F107; the owner's boards "Desktop · Result · you won" and "· didn't win", 1440 px; from
// 1024 px), in the shell's desktop chrome (My drops the top bar's section; the footer under it):
// - won: the dark card (YOU WON, "<prize> is yours", the board's line, the photo, the tiles Prize worth · You spent ·
//   Players, the entry + bids line only when it adds up to the server's spend) beside What happens now (the phone's
//   approved claim steps: plan D1), Confirm delivery details (the claim) or See prize status, Share your win and the
//   drop's every-bid page;
// - didn't win: the card (the photo, DROP ENDED, "<winner> won <prize>", the winner's spend when sent, the user's own
//   spend and bids, the balance line from the server's wallet) beside Find your next drop, every bid, Take it easy
//   (only with safer play on), then Your next chance (F94's week tiles);
// - cancelled, no winner and not decided yet: the phone's content in the same two columns (plan D15).
// The reads are ResultScreen's (result-screen.tsx), handed in; this chunk reads only the cached wallet, `/me`'s copy
// for nothing, and the shared upcoming list. Every amount is the server's, formatted here.
import {
  dropsQuery,
  readOnMountWhenMarked,
  walletQuery,
  type ApiClient,
  type Schemas,
} from "@drop/api";
import { WithMessages, useFormatEtb, useFormatNumber, useT } from "@drop/i18n";
import { messages as claimConfirm } from "@drop/i18n/messages/claimConfirm";
import { messages as dropCard } from "@drop/i18n/messages/dropCard";
import { messages as drops } from "@drop/i18n/messages/drops";
import { messages as winner } from "@drop/i18n/messages/winner";
import { ShareIcon, noBreak } from "@drop/ui";
import { Button, Photo, TrophyIcon, safePhoto } from "@drop/ui/kit";
import { useQuery } from "@tanstack/react-query";
import { memo, useEffect, useRef, type ReactNode } from "react";
import { useConfig } from "../../../config/use-config";
import { dropHref } from "../../../lib/links";
import { resultHref } from "../../../lib/result-href";
import type { Session } from "../../../lib/session";
import { useSettledSession } from "../../../lib/use-settled-session";
import { WRAP } from "../../../shell/desktop/skeleton-shapes";
import { ShellLink } from "../../../shell/shell-link";
import { LiveSlotsProvider } from "../../drops/live-slots";
import { WeekTile } from "../../drops/week-tile";
import { useShowsCount } from "../../home/launch-mode";
import { useShare, useSpentNote } from "../../winner/parts";
import type { ResultView } from "../result-view";
import { RESULT_BOX } from "./result-skeleton";
import styles from "./desktop.module.css";

/** The chunk's own copy: the claim steps it reuses (plan D1), the Winner page's lines (D2, D6) and F94's tile's. */
const COPY = { claimConfirm, winner, drops, dropCard };

/** Your next chance shows at most this many tiles (4 across from 1200 px, 3 below: plan D5). */
const NEXT = 4;

export interface DesktopResultProps {
  view: ResultView;
  drop: Schemas["DropDetail"];
  result: Schemas["DropResult"] | null;
  api: ApiClient;
  session: Session;
  /** The decided outcome's headline, read once it lands (the phone's live region). */
  announce?: string;
  /** The phone's support row (the drop's code, Help), under the actions; null without a code. */
  support: ReactNode;
  /** The phone's content for cancelled, no winner and not decided yet, laid in the left column (plan D15). */
  phoneBody: ReactNode;
}

export function DesktopResult(props: DesktopResultProps) {
  return (
    <WithMessages add={COPY}>
      <Page {...props} />
    </WithMessages>
  );
}

function Page({
  view,
  drop,
  result,
  api,
  session,
  announce,
  support,
  phoneBody,
}: DesktopResultProps) {
  const t = useT("result");
  let body: ReactNode;
  if (view.kind === "won" && result?.mine) {
    body = <Won view={view} drop={drop} mine={result.mine} api={api} support={support} />;
  } else if (view.kind === "lost" && result) {
    body = (
      <Lost view={view} drop={drop} result={result} api={api} session={session} support={support} />
    );
  } else {
    body = (
      <div className={RESULT_BOX.columns}>
        <div className={RESULT_BOX.main}>
          <section data-desktop-state="" className={`${styles.card} ${styles.stateCard}`}>
            {phoneBody}
          </section>
        </div>
        {support ? <div className={RESULT_BOX.aside}>{support}</div> : null}
      </div>
    );
  }
  return (
    <main data-desktop-result={view.kind} className={RESULT_BOX.page}>
      <div className={WRAP}>
        <h1 className="sr-only">{t("title")}</h1>
        <Announce text={announce ?? ""} />
        {body}
      </div>
    </main>
  );
}

/** "See every bid of this drop ›": the drop's public Winner page, every bid in its log (plan D7). */
function LogLink({ drop, className }: { drop: Schemas["DropDetail"]; className?: string }) {
  const states = useT("resultStates");
  const href = resultHref(drop);
  if (href === null) return null;
  return (
    <ShellLink href={href} data-log="" className={`${className} focus-ring`}>
      {states("desk.log")}
      <span aria-hidden="true">&nbsp;›</span>
    </ShellLink>
  );
}

function Tiles({
  tiles,
  dark,
}: {
  tiles: { key: string; label: string; value: string }[];
  dark: boolean;
}) {
  return (
    <dl className={dark ? styles.wonTiles : styles.tiles}>
      {tiles.map((tile) => (
        <div key={tile.key} data-tile={tile.key} className={dark ? styles.wonTile : styles.tile}>
          <dt className={dark ? styles.wonTileLabel : styles.tileLabel}>{tile.label}</dt>
          <dd className={dark ? styles.wonTileValue : styles.tileValue}>{tile.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Won({
  view,
  drop,
  mine,
  api,
  support,
}: {
  view: Extract<ResultView, { kind: "won" }>;
  drop: Schemas["DropDetail"];
  mine: NonNullable<Schemas["DropResult"]["mine"]>;
  api: ApiClient;
  support: ReactNode;
}) {
  const states = useT("resultStates");
  const common = useT("common");
  const w = useT("winner");
  const formatEtb = useFormatEtb();
  const num = useFormatNumber();
  const showsCount = useShowsCount();
  const spentNote = useSpentNote();
  const etb = (santim: number) => noBreak(formatEtb(santim));
  const photo = safePhoto(drop.product.imageMedium ?? drop.product.image);
  const tiles: { key: string; label: string; value: string }[] = [];
  const worth = drop.product.referencePriceSantim;
  if (worth != null) tiles.push({ key: "worth", label: common("prizeWorth"), value: etb(worth) });
  tiles.push({ key: "spent", label: states("youSpent"), value: etb(mine.spentSantim) });
  // Launch mode's rule (F103's tile): no small player count while DROP is new.
  if (showsCount(drop.registeredCount, drop.status)) {
    tiles.push({ key: "players", label: w("players"), value: num(drop.registeredCount) });
  }
  // The entry + bids line only when entry + the ladder's first fees is the server's spend (plan D2; F103's rule).
  const note = spentNote(drop, {
    winnerBidsUsed: mine.bidsUsed,
    winnerSpentSantim: mine.spentSantim,
  });
  return (
    <div className={RESULT_BOX.columns}>
      <div className={RESULT_BOX.main}>
        <section data-won="" aria-labelledby="won-title" className={styles.wonCard}>
          {photo ? <Photo src={photo} alt="" className={styles.wonPhoto} /> : null}
          <div className={styles.wonText}>
            <span className={styles.wonTag}>
              <TrophyIcon className="size-3.5" />
              {states("desk.wonTag")}
            </span>
            <h2 id="won-title" className={styles.wonTitle}>
              {states("desk.wonT", { product: drop.product.name })}
            </h2>
            <p className={styles.wonSub}>{states("desk.wonSub")}</p>
          </div>
          <Tiles tiles={tiles} dark />
          {note ? (
            <p data-spent-note="" className={styles.wonNote}>
              {note}
            </p>
          ) : null}
        </section>
      </div>
      <div className={RESULT_BOX.aside}>
        <section
          data-next=""
          aria-labelledby={view.next === "claim" ? "next-title" : undefined}
          className={`${styles.card} ${styles.nextCard}`}
        >
          {view.next === "claim" ? <ClaimSteps /> : null}
          <ClaimButton view={view} drop={drop} />
          <ShareWin api={api} code={drop.code ?? null} />
          <LogLink drop={drop} className={styles.textLink} />
        </section>
        {support}
      </div>
    </div>
  );
}

/**
 * The page's polite region. It mounts empty and the outcome is written into it after: a live region that arrives with
 * its text already in it isn't read out, and at this width the region is new when the outcome is known (the phone keeps
 * one region from loading to decided, F08a; its copy here is hidden from 1024 px).
 */
function Announce({ text }: { text: string }) {
  const region = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (region.current) region.current.textContent = text;
  }, [text]);
  return <p ref={region} data-outcome="" aria-live="polite" className="sr-only" />;
}

/**
 * What happens now: the phone's approved first claim step, then the board's call and delivery lines (plan D1: the
 * owner's "Yes, use it" to F99's delivery wording, 10 Dec 2026).
 */
function ClaimSteps() {
  const states = useT("resultStates");
  const confirm = useT("claimConfirm");
  const steps: [string, string | null][] = [
    [confirm("heading"), null],
    [states("desk.callT"), states("desk.callB")],
    [states("desk.deliveryT"), states("desk.deliveryB")],
  ];
  return (
    <>
      <h2 id="next-title" className={styles.cardTitle}>
        {states("desk.nextT")}
      </h2>
      <ol className={styles.steps}>
        {steps.map(([title, sub], index) => (
          <li key={index} className={styles.step}>
            <span
              aria-hidden="true"
              className={`${styles.stepNumber} ${index === 0 ? styles.stepFirst : ""}`}
            >
              {index + 1}
            </span>
            <span className={styles.stepText}>
              <b className={styles.stepTitle}>{title}</b>
              {sub ? <span className={styles.stepSub}>{sub}</span> : null}
            </span>
          </li>
        ))}
      </ol>
    </>
  );
}

/** Confirm delivery details opens the claim while it is AWARDED; afterwards the phone's See prize status. */
function ClaimButton({
  view,
  drop,
}: {
  view: Extract<ResultView, { kind: "won" }>;
  drop: Schemas["DropDetail"];
}) {
  const states = useT("resultStates");
  const claim = useT("claim");
  const href = dropHref(view.next === "claim" ? "/claim" : "/claim/status", drop);
  if (href === null || !href.startsWith("/")) return null;
  return (
    <Button href={href as `/${string}`} Link={ShellLink} className={styles.confirm}>
      {view.next === "claim" ? states("desk.confirm") : claim("status")}
    </Button>
  );
}

/** Share your win: the drop's share page copied, with the app's toast (the Winner page's way, plan D7); none without. */
function ShareWin({ api, code }: { api: ApiClient; code: string | null }) {
  const states = useT("resultStates");
  const share = useShare(api, code);
  if (!share) return null;
  return (
    <button type="button" onClick={share} className={`${styles.shareButton} focus-ring`}>
      <span className={styles.shareIcon}>
        <ShareIcon />
      </span>
      {states("desk.share")}
    </button>
  );
}

function Lost({
  view,
  drop,
  result,
  api,
  session,
  support,
}: {
  view: Extract<ResultView, { kind: "lost" }>;
  drop: Schemas["DropDetail"];
  result: Schemas["DropResult"];
  api: ApiClient;
  session: Session;
  support: ReactNode;
}) {
  const states = useT("resultStates");
  const w = useT("winner");
  const formatEtb = useFormatEtb();
  const num = useFormatNumber();
  const etb = (santim: number) => noBreak(formatEtb(santim));
  const { signedIn } = useSettledSession(session);
  const { flags } = useConfig(api, { readOnMount: false });
  // The balance: the top bar's own read of the server's wallet (the same options, no second read: plan D3).
  const wallet = useQuery({
    ...walletQuery(api),
    refetchOnMount: readOnMountWhenMarked,
    enabled: signedIn,
  });
  const photo = safePhoto(drop.product.imageMedium ?? drop.product.image);
  const mine = result.mine ?? null;
  const tiles = mine
    ? [
        { key: "spent", label: states("youSpent"), value: etb(mine.spentSantim) },
        { key: "bids", label: states("yourBids"), value: num(mine.bidsUsed) },
      ]
    : [];
  return (
    <>
      <div className={RESULT_BOX.columns}>
        <div className={RESULT_BOX.main}>
          <section
            data-lost=""
            aria-labelledby="lost-title"
            className={`${styles.card} ${styles.lostCard}`}
          >
            <div className={styles.lostStage}>
              {photo ? <Photo src={photo} alt="" className={styles.lostPhoto} /> : null}
            </div>
            <div className={styles.lostText}>
              <span className={styles.endedTag}>{states("ended")}</span>
              <h2 id="lost-title" className={styles.lostTitle}>
                {states("desk.lostT", { handle: view.winnerHandle, product: drop.product.name })}
              </h2>
              {result.winnerSpentSantim != null ? (
                <p data-winner-spent="" className={styles.lostSub}>
                  {states("desk.lostSub", {
                    handle: view.winnerHandle,
                    spent: etb(result.winnerSpentSantim),
                  })}
                </p>
              ) : null}
              {tiles.length > 0 ? <Tiles tiles={tiles} dark={false} /> : null}
              {/* Nothing else is charged: the server's balance, once known (never a figure worked out here). */}
              {mine && wallet.data ? (
                <p data-balance="" className={styles.lostNote}>
                  {states("desk.lostNote", { balance: etb(wallet.data.balanceSantim) })}
                </p>
              ) : null}
            </div>
          </section>
        </div>
        <div className={`${RESULT_BOX.aside} ${RESULT_BOX.asideNarrow}`}>
          <ShellLink href="/drops/" data-find="" className={`${styles.findButton} focus-ring`}>
            {w("find")}
          </ShellLink>
          <LogLink drop={drop} className={styles.logButton} />
          {/* Phase 1 hides safer play (`flags.saferPlay`): no Take it easy until it is on (plan D4). */}
          {flags.saferPlay ? (
            <ShellLink href="/me/limits/" data-easy="" className={`${styles.easy} focus-ring`}>
              <b className={styles.easyTitle}>{states("desk.lowT")}</b>
              <span className={styles.easyBody}>{states("desk.lowB")}</span>
            </ShellLink>
          ) : null}
          {support}
        </div>
      </div>
      <NextChance drop={drop} api={api} />
    </>
  );
}

/** Your next chance: F94's week tiles for the shared list's next scheduled drops other than this one (plan D5). */
const NextChance = memo(function NextChance({
  drop,
  api,
}: {
  drop: Schemas["DropDetail"];
  api: ApiClient;
}) {
  const states = useT("resultStates");
  // The cached list when it is fresh; one read on a cold open, after the result's own reads (this chunk mounts below).
  const upcoming = useQuery(dropsQuery(api, "upcoming"));
  const next = (upcoming.data?.items ?? [])
    .filter((other) => other.id !== drop.id && other.status === "SCHEDULED")
    .sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt))
    .slice(0, NEXT);
  if (next.length === 0) return null;
  return (
    <section data-next-chance="" aria-labelledby="chance-title" className={styles.chance}>
      <h2 id="chance-title" className={styles.chanceTitle}>
        {states("desk.nextDrops")}
      </h2>
      {/* F94's tiles read the screen's live slots (for the server's minute); none of them follows its drop. */}
      <LiveSlotsProvider>
        <ul className={styles.chanceTiles}>
          {next.map((other) => (
            <li key={other.id} className={styles.chanceTile}>
              <WeekTile drop={other} lazy={false} />
            </li>
          ))}
        </ul>
      </LiveSlotsProvider>
    </section>
  );
});
