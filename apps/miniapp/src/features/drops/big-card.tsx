"use client";

// The Drops tab's big card (F92, the owner's Version B board): Live now's and Today's, one look. The stage (160 px) with
// the LIVE pill or nothing (Today says its day in the heading), "✓ You're in" when joined, and the live bar ("Live
// clock", the time, the phase) or the starts bar (the 3 boxes, "Starting…" once the server's clock passes the start);
// name and prize; the players and when; the button, priced (rule 7). Only the page's first live card is strong mint,
// every other Join soft (the board); a joined Today card is the green "You're in · waiting room".
// Signed in, the card follows its drop (plan D4: Home's live-card state, `useLiveCard`): a Today card's lifecycle alone
// (lifecycle-only), so `started`, `closed`, `cancelled` and `postponed` reach the live store, which writes them into the
// cached rows, and the card reports what it heard (heard-status.ts) for the page to re-section. A guest has no socket:
// no clock (the owner, 7 Dec: LIVE and the count only), the row's status alone, and Join opens the sign-in sheet over
// this page with the drop's join as `next` (D9). No bell (the owner).
import type { Schemas } from "@drop/api";
import { formatCountdown } from "@drop/core-ts";
import { useFormatDate, useFormatEtb, useT } from "@drop/i18n";
import { NO_TIME } from "@drop/ui";
import { StatusPill } from "@drop/ui/kit";
import { Fragment, useEffect, useId, type ReactNode } from "react";
import { ShellLink } from "../../shell/shell-link";
import { openSignIn } from "../auth/sign-in-url";
import { JoinedTag, Players, Prize, Stage } from "../home/card-parts";
import {
  EndedLine,
  LiveBar,
  StartCounter,
  StartsBar,
  useLiveCard,
  useStartReached,
  useWhen,
} from "../home/home-card";
import { ItemChips, KitTag } from "../home/kit-parts";
import { useShowsCount } from "../home/launch-mode";
import { cardAction, detailHref } from "./drop-card-action";
import { isEndedStatus } from "./ended-statuses";
import { useReportHeard } from "./heard-status";
import { ENDED, isRunningStatus, movesOn, type HeardWord } from "./week";

type Drop = Schemas["DropSummary"];
type Look = "strong" | "soft" | "joined";
type BigAction = { label: string; href: string; look: Look; signIn: boolean };

/** The card's one action (drop-card-action.ts): strong only where the page puts its one strong button. */
function useBigAction(drop: Drop, { guest, strong }: { guest: boolean; strong: boolean }) {
  const card = useT("dropCard");
  const home = useT("home");
  const etb = useFormatEtb();
  const action = cardAction(drop);
  if (action === null) return null;
  const look: Look = strong && !guest ? "strong" : "soft";
  switch (action.kind) {
    case "enterLive":
      return { label: home("backLive"), href: action.href, look, signIn: false } as BigAction;
    case "inSoon":
      return {
        label: card("inSoon"),
        href: action.href,
        look: "joined",
        signIn: false,
      } as BigAction;
    case "joinLive":
    case "join": {
      // A free drop's price is "Free", never "ETB 0" (F26a review M1).
      const label =
        action.feeSantim === 0
          ? home("joinFree")
          : card(action.kind, { entry: etb(action.feeSantim) });
      return { label, href: action.href, look, signIn: guest } as BigAction;
    }
  }
}

const LOOK: Record<Look, string> = {
  strong: "bg-mint text-indigo active:bg-mint-pressed",
  soft: "bg-mint-soft text-link inset-shadow-ring-soft active:bg-line-soft",
  joined: "bg-green-tint text-green-text active:bg-line-soft",
};

/** The 48 px button over the card's stretched link: a link, or a guest's sign-in sheet over this page. */
function BigButton({ action, describedBy }: { action: BigAction; describedBy: string }) {
  const className = `relative z-10 mt-s-4 flex min-h-btn-h-2 w-full items-center justify-center rounded-v2-card px-s-7 text-center text-body-l focus-ring transition-colors duration-fast ease-standard ${LOOK[action.look]}`;
  return action.signIn ? (
    <button
      type="button"
      aria-describedby={describedBy}
      onClick={() => openSignIn("join", action.href)}
      className={className}
    >
      {action.label}
    </button>
  ) : (
    <ShellLink
      href={action.href as `/${string}`}
      aria-describedby={describedBy}
      className={className}
    >
      {action.label}
    </ShellLink>
  );
}

/** "Starting…" in the starts bar's place: the start has passed on the server's clock, the server hasn't said LIVE. */
function StartingBar() {
  const t = useT("drops");
  return (
    <div className="flex min-h-11.5 items-center rounded-box bg-white px-s-5 text-body-s font-bold text-text shadow-float">
      {t("starting")}
    </div>
  );
}

/** The parts of the meta line, a dot between each. */
function Meta({ parts }: { parts: ReactNode[] }) {
  return (
    <p className="mt-0.5 flex flex-wrap items-center gap-x-s-2 px-0.5 text-caption text-text-3">
      {parts.map((part, i) => (
        <Fragment key={i}>
          {i > 0 ? <span aria-hidden="true">·</span> : null}
          {part}
        </Fragment>
      ))}
    </p>
  );
}

export function BigCard({
  drop,
  guest,
  strong,
  priority,
  listSettled,
  inLine = false,
}: {
  /** The row with its effective status (the heard one when further on: week.ts). */
  drop: Drop;
  guest: boolean;
  /** The page's one strong button: the first live card's. */
  strong: boolean;
  priority: boolean;
  listSettled: boolean;
  /** The desktop board's live card (F94 plan D10): "N bidding · you're in" when joined. The phone never sets it. */
  inLine?: boolean;
}) {
  const t = useT("drops");
  const home = useT("home");
  const card = useT("dropCard");
  const formatDate = useFormatDate();
  const shows = useShowsCount();
  const nameId = useId();
  const report = useReportHeard();
  const { ref, live, clock, ended, running, resultComing, actionDrop, count } = useLiveCard(
    drop,
    listSettled,
    // Lifecycle-only for a drop not running that the user isn't in: a joined one's sub is the room (review L1, as Home).
    { follow: !guest, lifecycleOnly: !isRunningStatus(drop.status) && drop.isRegistered !== true },
  );
  // What the socket said, for the page's sections (plan D4): its status, or that the drop ended. Reported only when it
  // moves the drop on from its row (review Q4: a word the row already says re-renders nothing).
  const heard: HeardWord | null = ended
    ? live.status !== null && isEndedStatus(live.status)
      ? live.status
      : ENDED
    : live.status;
  useEffect(() => {
    if (heard !== null && movesOn(heard, drop.status)) report(drop.id, heard);
  }, [report, drop.id, drop.status, heard]);
  const reached = useStartReached(drop.startAt, !running);
  const action = useBigAction(actionDrop, { guest, strong });
  const when = useWhen(drop);
  if (ended) return null;

  const joined = drop.isRegistered === true;
  const isKit = drop.product.kind === "KIT";
  const prize = drop.product.referencePriceSantim ?? null;
  // Desktop only: the user's place in a running drop they're in, with the count (the board's bold "· you're in").
  const youreIn = inLine && running && joined ? t("inMeta") : null;
  const players = shows(count, running ? "LIVE" : "SCHEDULED") ? (
    <Players>
      {/* One text: the count and "you're in" one flex item (the Players row spaces its icon). */}
      {running
        ? youreIn
          ? `${home("bidding", { count })} · ${youreIn}`
          : home("bidding", { count })
        : card("players", { count })}
    </Players>
  ) : youreIn ? (
    <span className="font-bold text-text">{youreIn}</span>
  ) : null;
  const time = formatDate(drop.startAt, "clock");
  const parts: ReactNode[] = running
    ? [players, home("liveNow"), t("startedAt", { time })]
    : // Today says its day in the heading: the card says the time (the board), or "Moved to …" when postponed (D15).
      [players, drop.postponedFromStartAt ? when : time];
  const state = running
    ? resultComing
      ? "ended"
      : joined
        ? "live-joined"
        : "live"
    : reached
      ? "starting"
      : joined
        ? "today-joined"
        : "today";
  const bar = running ? (
    // A guest has no ticket, so no clock: the pill and the count, never a made-up time.
    guest ? null : (
      <LiveBar
        time={clock.remainingMs === null ? NO_TIME : formatCountdown(clock.remainingMs)}
        phase={clock.phase}
        stale={clock.stale}
      />
    )
  ) : reached ? (
    <StartingBar />
  ) : (
    <StartsBar counter={<StartCounter startAt={drop.startAt} />} />
  );
  return (
    <article
      ref={ref}
      aria-labelledby={nameId}
      data-card={state}
      className="relative rounded-v3-card bg-white p-s-4 shadow-card"
    >
      <Stage
        imageUrl={drop.product.imageMedium ?? drop.product.image}
        priority={priority}
        className="h-40 rounded-v2-card"
      >
        {running ? (
          <span className="absolute top-s-4 left-s-4">
            <StatusPill kind="live" />
          </span>
        ) : null}
        {/* Desktop's live card says it in its meta line instead (the board: once, F94 review D2). */}
        {joined && youreIn === null ? (
          <span className="absolute top-s-4 right-s-4">
            <JoinedTag />
          </span>
        ) : null}
        <span className="absolute inset-x-s-4 bottom-s-4 flex justify-center">{bar}</span>
      </Stage>
      {isKit ? (
        <span className="mt-s-4 flex px-0.5">
          <KitTag />
        </span>
      ) : null}
      <div
        className={`${isKit ? "mt-s-2" : "mt-s-4"} flex items-baseline justify-between gap-s-3 px-0.5`}
      >
        <h3 id={nameId} className="min-w-0 truncate text-body-l text-text">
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
      <Meta parts={parts.filter((part) => part !== null)} />
      {isKit ? <ItemChips drop={drop} /> : null}
      {resultComing ? (
        <EndedLine />
      ) : action ? (
        <BigButton action={action} describedBy={nameId} />
      ) : null}
    </article>
  );
}
