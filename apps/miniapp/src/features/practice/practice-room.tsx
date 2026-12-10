"use client";

// B3b `/practice/live`, the free round (F35; F110: the owner's row 13 "3 free round" on the phone, Desktop row 7 from
// 1024 px): the practice engine on the shared ticker against labelled bots. The header (the round's thumbnail, its name,
// PRACTICE, who's in it), "Practice drop · no money, no prize", who leads, the last bids, and the bottom bar: the clock,
// the phase line, "One tap, one bid. Nothing is charged.", the bids left, the free bid button, "Practice bids are free
// and don't count." No money state at all; nothing is sent (rule 6). The intro (A5Intro) starts the round; its end
// replaces this page with Done and the round's figures (plan D3).
import type { ApiClient } from "@drop/api";
import { useT } from "@drop/i18n";
import { CheckIcon } from "@drop/ui";
import { Banner, Button, Sheet } from "@drop/ui/kit";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { LazyBoundary } from "../../components/lazy-boundary";
import { BackLink } from "../../lib/back";
import type { Session } from "../../lib/session";
import { reportDesktopFailure, useDesktopFailed } from "../../shell/desktop-pages";
import { ShellLink } from "../../shell/shell-link";
import { useDesktopLayout, useDesktopLoading } from "../../shell/use-desktop";
import { Age } from "../live/components/bid-feed";
import { LazyDesktopPractice } from "./desktop/desktop-practice-lazy";
import { PracticeSkeleton } from "./desktop/practice-skeleton";
import { PATH } from "./lesson-data";
import { markPracticeDone } from "./practice-done";
import { ArrowLeftIcon } from "./practice-icons";
import { resultHref } from "./practice-result";
import {
  ClockFace,
  Mark,
  PhaseText,
  PlayerName,
  PracticeBidButton,
  PracticeChip,
  Thumb,
  useRoomModel,
  usePracticeMe,
  type RoomModel,
} from "./round-parts";
import { usePracticeRound, type PracticeView } from "./use-practice-round";

/** Where the intro's "Not now" and its × go (the board's A2Home). */
const LEAVE_HREF = "/";

export function PracticeRoom({
  seed,
  api,
  session,
}: {
  seed?: () => number;
  api?: ApiClient;
  session?: Session;
}) {
  const view = usePracticeRound(seed);
  const me = usePracticeMe({ ...(api ? { api } : {}), ...(session ? { session } : {}) });
  const model = useRoomModel(view, me);
  const router = useRouter();
  // Done's page data, fetched as the round opens (the round itself sends nothing: rule 6), so its end lands on Done a
  // round trip sooner on a slow network. Its code still loads at the end: Done is a page change, like any link.
  useEffect(() => {
    router.prefetch(PATH.done);
  }, [router]);
  // The round is over: Home's Get started ticks its practice step (F36), and Done shows the round (replaced, so Back
  // from Done goes to the step before the round). Once per round, whatever re-renders until the page changes.
  const done = view.result ? resultHref(view.result) : null;
  const replaced = useRef<string | null>(null);
  useEffect(() => {
    if (done === null || replaced.current === done) return;
    replaced.current = done;
    markPracticeDone();
    router.replace(done);
  }, [done, router]);
  return (
    <>
      <RoomLayout model={model} />
      <Intro view={view} />
    </>
  );
}

/** The free round at its width (the lessons' rule, tour-screen.tsx): the desktop page from 1024 px, else the phone's. */
function RoomLayout({ model }: { model: RoomModel }) {
  const desktop = useDesktopLayout();
  const failed = useDesktopFailed();
  const loading = useDesktopLoading();
  if (desktop) {
    return (
      <LazyBoundary
        fallback={<PracticeLive model={model} hidden={false} />}
        holding={<PracticeSkeleton step="live" />}
        onFail={reportDesktopFailure}
      >
        <LazyDesktopPractice view={{ kind: "room", model }} />
      </LazyBoundary>
    );
  }
  return (
    <>
      <PracticeLive model={model} hidden={!failed} />
      {loading ? (
        <div className="hidden lg:block">
          <PracticeSkeleton step="live" />
        </div>
      ) : null}
    </>
  );
}

/** A5Intro: what the round is, then Start (a new round on a new seed) or Not now. From 1024 px a centred pop-up. */
function Intro({ view }: { view: PracticeView }) {
  const t = useT("practice");
  const router = useRouter();
  return (
    <Sheet
      open={view.state.status === "intro"}
      onClose={() => router.push(LEAVE_HREF)}
      title={t("introTitle")}
      modal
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
  );
}

/** The round's header: back (to the quiz when opened first), the thumbnail, the name, PRACTICE and who's in it. */
function RoomHeader({ model }: { model: RoomModel }) {
  const t = useT("practice");
  return (
    <header className="flex min-h-16 shrink-0 items-center gap-s-2 bg-white py-s-2 pr-s-5 pl-s-1 shadow-[inset_0_-1px_0_var(--c-line-soft)]">
      <BackLink
        href={PATH.quiz}
        aria-label={t("leave")}
        className="flex size-12 flex-none items-center justify-center rounded-pill text-text focus-ring"
      >
        <ArrowLeftIcon className="size-5.5" />
      </BackLink>
      <Thumb className="size-11 rounded-md" />
      {/* The name wraps rather than cut off (the board's ellipsis hides a word at 360 px). */}
      <span className="flex min-w-0 flex-1 flex-col">
        <b className="text-body-s">{t("pName")}</b>
        <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 text-micro text-text-3">
          <PracticeChip className="min-h-5 rounded-[10px] px-[7px] text-micro" />
          <span>{t("pWho", { bots: model.view.botCount })}</span>
        </span>
      </span>
    </header>
  );
}

/** Who leads, on white under the band: "Leading now", the name and its line, and the round's bid count. */
function LeaderBand({ model }: { model: RoomModel }) {
  const t = useT("practice");
  const { leader } = model;
  if (!leader) return null;
  const count = model.view.state.bids.length;
  return (
    <div
      data-leader={leader.bot ? "bot" : "you"}
      className="flex items-center gap-s-4 bg-white px-page-x py-3"
    >
      <Mark player={leader} className="size-11 text-[17px] leading-[26px]" />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-micro text-text-3">{t("leadL")}</span>
        <PlayerName player={leader} className="text-title text-text" />
        {leader.bot ? <span className="text-micro text-text-3">{leader.line}</span> : null}
      </span>
      <span className="flex flex-none flex-col items-end">
        <b className="text-h3 leading-none tabular-nums">{count}</b>
        <span className="mt-1 text-micro text-text-3">{t("bidsL", { count })}</span>
      </span>
    </div>
  );
}

/** The last three bids, newest first: bots labelled, the user's own row tinted (with their mask when signed in). */
function LastBids({ model }: { model: RoomModel }) {
  const t = useT("practice");
  const live = useT("live");
  if (model.rows.length === 0) return null;
  return (
    <section aria-labelledby="practice-last-bids" className="px-3 pt-3.5">
      <h2 id="practice-last-bids" className="px-1 text-caption font-bold text-text-3">
        {t("recentL")}
      </h2>
      <ul className="mt-1.5 flex flex-col">
        {model.rows.map((row) => (
          <li
            key={row.seq}
            data-you={!row.bot || undefined}
            className={`flex items-center gap-s-3 rounded-[14px] px-s-2 py-[9px] ${row.bot ? "" : "bg-indigo-tint"}`}
          >
            <Mark player={row} className="size-9 text-[15px] leading-[23px]" />
            <span className="flex min-w-0 flex-1 flex-col">
              <PlayerName player={row} className="text-body-s text-text" />
              {row.line ? (
                <span className="truncate text-micro text-text-3 tabular-nums">{row.line}</span>
              ) : null}
            </span>
            <span className="flex flex-none flex-col items-end text-micro text-text-3 tabular-nums">
              <b className="text-body-s text-text">{live("seq", { seq: row.seq })}</b>
              <Age at={row.at} serverOffsetMs={0} />
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The pinned bottom bar: the clock, the phase, the two lines, the free button, and the note under it. */
function BottomBar({ model }: { model: RoomModel }) {
  const t = useT("practice");
  const { state, maxBids } = model.view;
  return (
    <section className="shrink-0 rounded-t-[26px] bg-white px-5 pt-[18px] pb-[calc(16px+env(safe-area-inset-bottom))] text-center shadow-sheet">
      <ClockFace
        model={model}
        className="h-21 px-[30px] text-[60px] leading-none tracking-[-2px]"
      />
      <PhaseText model={model} className="mt-2 text-caption" />
      {model.offer ? <p className="mt-1.5 text-caption text-text-2">{t("oneBid")}</p> : null}
      <p className="mt-0.5 text-caption text-text-3 tabular-nums">
        {t("spend", { left: state.myBidsLeft, maxBids })}
      </p>
      <PracticeBidButton
        model={model}
        className="mt-3 min-h-15 rounded-v2-card px-s-6 text-[18px] leading-[27px]"
      />
      <p className="mt-2 text-micro text-text-3">{t("hint")}</p>
    </section>
  );
}

/** The phone page (row 13). `hidden`: hidden from 1024 px, where the desktop page (or its skeleton) shows. */
function PracticeLive({ model, hidden }: { model: RoomModel; hidden: boolean }) {
  const t = useT("practice");
  const live = useT("live");
  return (
    <main className={`mx-auto flex h-dvh max-w-md flex-col bg-paper ${hidden ? "lg:hidden" : ""}`}>
      <h1 className="sr-only">{t("introTitle")}</h1>
      <RoomHeader model={model} />
      {/* Full width under the header, as the board draws it. */}
      <div className="shrink-0">
        <Banner tone="info" text={t("banner")} />
      </div>
      {/* Being outbid by a bot, read at once (the room's A3): an always-mounted region. */}
      <p className="sr-only" aria-live="assertive">
        {model.outbidBy ? live("outbid", { handle: model.outbidBy }) : ""}
      </p>
      {/* Named for the page: the list inside is its own "Last bids" region (axe's landmark-unique). */}
      <div
        role="region"
        aria-label={t("introTitle")}
        tabIndex={0}
        className="flex min-h-0 flex-1 flex-col overflow-y-auto pb-s-4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-indigo"
      >
        <LeaderBand model={model} />
        <LastBids model={model} />
      </div>
      <BottomBar model={model} />
    </main>
  );
}
