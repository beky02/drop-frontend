"use client";

// The Drops tab (F92, the owner's Version B, 7 Dec 2026): big cards only for what needs action now (Live now, then
// Tonight or Today), the rest of the week (tomorrow to day 6, Addis time) as photo tiles two per row, Just ended (the
// first 3 winners) and the end card. Its own header (the ● N LIVE pill; the shell draws none here, plan D1), the guest
// strip, the type chips (`?type=` in the URL, replaced, never pushed), and the trust line only when it is true of every
// drop in view (the owner: "Hide it then").
// Reads (plan D2): Home's two shared `/drops` lists (one key each, already followed to the end), "joined" from
// `/me/drops` with a session, `/winners` on All only, `/config`'s `defaultDrop` from the boot's read. No interval: the
// lists live 60 s and are read again on a return past that (the app's focus rule). Socket lifecycle events move cards
// between sections through the rows the live store patches and what the followed cards heard (heard-status.ts).
// States: loading (1 big card + 4 tiles, the slow note), error (the app's G-state, "Couldn't load drops."), offline
// (its G-state without data, the banner over a loaded list), an empty chip, nothing in the week.
// From 1024 px (F94): the owner's desktop board (desktop/), its own lazy chunk, from the same view (drops-view.ts).
import { dropsQuery, type ApiClient, type Schemas } from "@drop/api";
import { useFormatEtb, useT } from "@drop/i18n";
import { States, noBreak } from "@drop/ui";
import { Banner, FilterChips, Skeleton } from "@drop/ui/kit";
import { useQuery } from "@tanstack/react-query";
import { useId, useMemo, type ReactNode } from "react";
import { LazyBoundary } from "../../components/lazy-boundary";
import { GenericError } from "../../components/generic-error";
import { api as appApi, session as appSession } from "../../lib/api";
import type { Session } from "../../lib/session";
import { useOnline } from "../../lib/use-online";
import { useSettledSession } from "../../lib/use-settled-session";
import { reportDesktopFailure, useDesktopFailed } from "../../shell/desktop-pages";
import { useDesktopLayout, useDesktopLoading } from "../../shell/use-desktop";
import { ShieldIcon } from "../home/kit-parts";
import { useDayWord } from "../home/day-word";
import { watchListClock } from "../home/server-offset";
import { BigCard } from "./big-card";
import { LazyDesktopDrops } from "./desktop/desktop-drops-lazy";
import { DropsSkeleton } from "./desktop/drops-skeleton";
import { DropsHeader, GuestStrip } from "./drops-header";
import {
  CHIP_KEY,
  firstLoadFailed,
  useDropsView,
  useTodayCaption,
  type DropsList,
  type DropsView,
} from "./drops-view";
import { EndCard } from "./end-card";
import { createHeard, HeardProvider, type Heard } from "./heard-status";
import { JustEnded } from "./just-ended";
import { LiveSlotsProvider } from "./live-slots";
import { SectionHeading } from "./section-heading";
import { useJoined, useSelectJoined } from "./use-joined";
import { laterDays, tonight, typeFrom, type DropType, type Week } from "./week";
import { WeekTile } from "./week-tile";

export interface DropsDeps {
  api?: ApiClient;
  session?: Session;
}

/** Tiles past this many skip their layout until near the screen (plan D14). */
const EAGER_TILES = 4;

export function DropsScreen({ api = appApi, session = appSession }: DropsDeps) {
  // The shared lists' X-Server-Time sampler on this client before they are read (a cold start on /drops has it too).
  watchListClock(api);
  const { settled, signedIn } = useSettledSession(session);
  // The public lists (token-less, B31) with "joined" from the user's own read (F64).
  const joined = useJoined({ api, session });
  const select = useSelectJoined(joined);
  const live = useQuery({ ...dropsQuery(api, "live"), enabled: settled, select });
  const upcoming = useQuery({ ...dropsQuery(api, "upcoming"), enabled: settled, select });
  const heard = useMemo(() => createHeard(), []);
  return (
    <LiveSlotsProvider>
      <HeardProvider value={heard}>
        <Layouts
          deps={{ api, session }}
          live={live}
          upcoming={upcoming}
          joinedPending={joined.pending}
          settled={settled}
          signedIn={signedIn}
          heard={heard}
        />
      </HeardProvider>
    </LiveSlotsProvider>
  );
}

/**
 * The page from the shared view (drops-view.ts, under the live slots: the server's today reads their offset), in the
 * phone layout or, from 1024 px, the owner's desktop board (F94 plan D7), its own chunk. The exported HTML and the first
 * render are the phone's (the width isn't known before), hidden from 1024 px so the phone page never flashes there. A
 * desktop chunk that failed brings the phone page back at every width for the visit (D19).
 */
function Layouts({
  deps,
  live,
  upcoming,
  joinedPending,
  settled,
  signedIn,
  heard,
}: {
  deps: { api: ApiClient; session: Session };
  live: DropsList;
  upcoming: DropsList;
  joinedPending: boolean;
  settled: boolean;
  signedIn: boolean;
  heard: Heard;
}) {
  const common = useT("common");
  const states = useT("states");
  const online = useOnline();
  const view = useDropsView({
    api: deps.api,
    live,
    upcoming,
    joinedPending,
    settled,
    signedIn,
    heard,
  });
  // A desktop chunk that failed on this visit (the shell's or this page's): the phone page at every width.
  const desktopFailed = useDesktopFailed();
  const desktop = useDesktopLayout();
  const desktopLoading = useDesktopLoading();
  const status = (
    // The list's first load failing (the G-state on screen), read out once, politely (F04 A8).
    <p role="status" className="sr-only">
      {firstLoadFailed(live) || firstLoadFailed(upcoming) ? common("errorTitle") : ""}
    </p>
  );
  const banner =
    online || (live.data === undefined && upcoming.data === undefined) ? null : (
      <Banner tone="offline" text={states("offTitle")} />
    );
  const phone = (hidden: boolean) => (
    <main className={`mx-auto flex max-w-md flex-col ${hidden ? "lg:hidden" : ""}`}>
      {status}
      {banner}
      <Page view={view} deps={deps} />
    </main>
  );
  return desktop ? (
    <LazyBoundary fallback={phone(false)} holding={<DropsSkeleton />} onFail={reportDesktopFailure}>
      <LazyDesktopDrops view={view} deps={deps} status={status} banner={banner} />
    </LazyBoundary>
  ) : (
    <>
      {phone(!desktopFailed)}
      {desktopLoading ? <DesktopShape slow={view.slow} /> : null}
    </>
  );
}

/**
 * From 1024 px before the width is known (the exported HTML, the hydration render): the desktop page's skeleton by CSS
 * (F98 plan D2), never the phone page or a blank area there.
 */
function DesktopShape({ slow }: { slow?: boolean }) {
  return (
    <div className="hidden lg:block">
      <DropsSkeleton slow={slow} />
    </div>
  );
}

/** The phone page (F92), from the shared view: its markup unchanged by F94 (AC2). */
function Page({ view, deps }: { view: DropsView; deps: { api: ApiClient; session: Session } }) {
  const t = useT("drops");
  const etb = useFormatEtb();
  const { settled, signedIn, guest, type, setType, liveId, failed, ready } = view;

  const header = (
    <>
      <DropsHeader
        liveCount={view.liveCount}
        onLive={view.scrollToLive}
        settled={settled}
        signedIn={signedIn}
        deps={deps}
      />
      {guest ? <GuestStrip /> : null}
    </>
  );

  if (failed) {
    return (
      <>
        {header}
        <div className="mt-s-9 px-page-x">
          {failed.network ? (
            <States state="offline" onRetry={failed.retry} retryBusy={failed.busy} />
          ) : (
            <GenericError onRetry={failed.retry} busy={failed.busy} body={t("errorBody")} />
          )}
        </div>
      </>
    );
  }
  if (ready === null) {
    return (
      <>
        {header}
        <Loading slow={view.slow} />
      </>
    );
  }

  const { nowMs, shown, chips, trust, nothing, empty } = ready;
  return (
    <>
      {header}
      <div className="flex flex-col px-page-x">
        {nothing ? null : (
          // The row runs to the screen's edges, as the board's.
          <FilterChips
            className="-mx-page-x mt-s-1 px-page-x"
            label={t("filterLabel")}
            value={type}
            onChange={(value) => setType(typeFrom(value))}
            options={chips.map((chip) => ({
              value: chip.type,
              label: t(CHIP_KEY[chip.type]),
              count: chip.count,
            }))}
          />
        )}
        {trust ? (
          <p className="mt-s-3 flex items-start gap-s-2 text-micro font-semibold text-text-2">
            <ShieldIcon className="size-4 shrink-0 text-green-text" />
            <span>
              {t("trust", {
                entry: noBreak(etb(trust.entryFeeSantim)),
                max: noBreak(etb(trust.maxSpendSantim)),
              })}
            </span>
          </p>
        ) : null}
        {nothing ? (
          <Empty line={t("nothing")} />
        ) : empty ? (
          <Empty
            line={t(empty)}
            action={
              <button
                type="button"
                onClick={() => setType("all")}
                className="mt-s-2 rounded-xs py-3.5 text-body-s font-bold text-link focus-ring"
              >
                {t("seeAll")}
                <span aria-hidden="true">&nbsp;›</span>
              </button>
            }
          />
        ) : (
          <Sections
            week={shown}
            type={type}
            nowMs={nowMs}
            guest={guest}
            liveId={liveId}
            listSettled={ready.listSettled}
          />
        )}
        {type === "all" ? <JustEnded winners={view.winners} /> : null}
        <EndCard guest={guest} />
      </div>
    </>
  );
}

/** Loading: one big card and four tiles (plan D12), and the slow note. */
function Loading({ slow }: { slow: boolean }) {
  const states = useT("states");
  return (
    <div className="mt-s-4 flex flex-col gap-s-6 px-page-x" aria-busy="true">
      {slow ? <p className="text-center text-body-s text-text-3">{states("loadingSlow")}</p> : null}
      <Skeleton variant="card" />
      <div className="grid grid-cols-2 gap-s-4">
        <Skeleton variant="card" count={2} />
        <Skeleton variant="card" count={2} />
      </div>
    </div>
  );
}

const noop = () => undefined;

/** The exported page's first paint, before the URL's chip is known (the `<Suspense>` fallback): the title and loading. */
export function DropsLoading() {
  const desktopLoading = useDesktopLoading();
  return (
    <>
      <main className="mx-auto flex max-w-md flex-col lg:hidden">
        <DropsHeader liveCount={null} onLive={noop} settled={false} signedIn={false} deps={{}} />
        <Loading slow={false} />
      </main>
      {desktopLoading ? <DesktopShape /> : null}
    </>
  );
}

/** An empty view's line (nothing this week, or nothing under the chip), and its way back. */
function Empty({ line, action }: { line: string; action?: ReactNode }) {
  return (
    <div className="mt-s-9 flex flex-col items-center rounded-lg bg-white px-s-7 py-s-9 text-center inset-shadow-ring-1">
      <p className="text-body-s font-bold text-text">{line}</p>
      {action}
    </div>
  );
}

function Sections({
  week,
  type,
  nowMs,
  guest,
  liveId,
  listSettled: settled,
}: {
  week: Week;
  type: DropType;
  nowMs: number;
  guest: boolean;
  liveId: string;
  listSettled: boolean;
}) {
  const t = useT("drops");
  const todayId = useId();
  const laterId = useId();
  const dayWord = useDayWord();
  const todayCaption = useTodayCaption(nowMs);
  const days = laterDays(week.later, nowMs);
  const laterCaption =
    type === "kit"
      ? t("laterKits", { count: week.later.length })
      : t("laterCount", { count: week.later.length });
  const firstBig = week.live[0] ?? week.today[0];
  return (
    <>
      {week.live.length > 0 ? (
        <section id={liveId} aria-labelledby={`${liveId}-h`} className="mt-s-2">
          <SectionHeading id={`${liveId}-h`} title={t("liveNow")} dot />
          <ul className="mt-0.5 flex flex-col gap-s-6">
            {week.live.map((drop, i) => (
              <li key={drop.id}>
                <BigCard
                  drop={drop}
                  guest={guest}
                  strong={i === 0}
                  priority={drop === firstBig}
                  listSettled={settled}
                />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {week.today.length > 0 ? (
        <section aria-labelledby={todayId} className="mt-s-3">
          <SectionHeading
            id={todayId}
            title={tonight(week.today) ? t("tonight") : t("today")}
            aside={todayCaption}
          />
          <ul className="mt-0.5 flex flex-col gap-s-6">
            {week.today.map((drop) => (
              <li key={drop.id}>
                <BigCard
                  drop={drop}
                  guest={guest}
                  strong={false}
                  priority={drop === firstBig}
                  listSettled={settled}
                />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {week.later.length > 0 && days === null ? (
        <section aria-labelledby={laterId} className="mt-s-3">
          <SectionHeading id={laterId} title={t("later")} aside={laterCaption} />
          <Tiles drops={week.later} from={0} />
        </section>
      ) : null}
      {days?.map(({ day, drops }, i) => (
        <DaySection
          key={day}
          title={dayWord(drops[0]!.startAt, nowMs)}
          aside={t("laterCount", { count: drops.length })}
          drops={drops}
          from={days.slice(0, i).reduce((sum, d) => sum + d.drops.length, 0)}
        />
      ))}
    </>
  );
}

/** One day of the week past 8 later drops (plan D3). */
function DaySection({
  title,
  aside,
  drops,
  from,
}: {
  title: string;
  aside: string;
  drops: Schemas["DropSummary"][];
  from: number;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="mt-s-3">
      <SectionHeading id={id} title={title} aside={aside} />
      <Tiles drops={drops} from={from} />
    </section>
  );
}

/** Tiles two per row; `from` is the first one's place among every later tile (the first 4 lay out at once). */
function Tiles({ drops, from }: { drops: Schemas["DropSummary"][]; from: number }) {
  return (
    <ul className="mt-0.5 grid grid-cols-2 gap-s-4">
      {drops.map((drop, i) => (
        <li key={drop.id} className="flex min-w-0">
          <WeekTile drop={drop} lazy={from + i >= EAGER_TILES} />
        </li>
      ))}
    </ul>
  );
}
