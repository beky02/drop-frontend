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
import { dropsQuery, toProblem, winnersQuery, type ApiClient, type Schemas } from "@drop/api";
import { serverNowMs, toEthiopian } from "@drop/core-ts";
import { useFormatDate, useFormatEtb, useLocale, useT } from "@drop/i18n";
import { States, noBreak, useNowSelect } from "@drop/ui";
import { Banner, FilterChips, Skeleton } from "@drop/ui/kit";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useMemo, useRef, type ReactNode } from "react";
import { GenericError } from "../../components/generic-error";
import { useDefaultDrop } from "../../config/use-default-drop";
import { addisDay } from "../../lib/addis-date";
import { api as appApi, session as appSession } from "../../lib/api";
import type { Session } from "../../lib/session";
import { useOnline } from "../../lib/use-online";
import { useSettledSession } from "../../lib/use-settled-session";
import { ShieldIcon } from "../home/kit-parts";
import { useDayWord } from "../home/day-word";
import { useHomeOffset, watchListClock } from "../home/server-offset";
import { useSlow } from "../home/use-slow";
import { BigCard } from "./big-card";
import { DropsHeader, GuestStrip } from "./drops-header";
import { EndCard } from "./end-card";
import { createHeard, HeardProvider, useHeardMap, type Heard } from "./heard-status";
import { JustEnded } from "./just-ended";
import { listSettled } from "./live-clock";
import { LiveSlotsProvider } from "./live-slots";
import { SectionHeading } from "./section-heading";
import { useJoined, useSelectJoined } from "./use-joined";
import {
  addisDayStart,
  chipsOf,
  filterWeek,
  inView,
  laterDays,
  tonight,
  trustShown,
  typeFrom,
  typeParam,
  weekOf,
  type DropType,
  type Week,
} from "./week";
import { WeekTile } from "./week-tile";

export interface DropsDeps {
  api?: ApiClient;
  session?: Session;
}

type List = UseQueryResult<{ items: Schemas["DropSummary"][] }>;

/** A list whose first load failed (a failed refetch keeps the loaded list; the banner says why). */
const firstLoadFailed = (list: List) => list.isError && list.data === undefined;

/** Tiles past this many skip their layout until near the screen (plan D14). */
const EAGER_TILES = 4;

/** The chips' copy keys. */
const CHIP_KEY = {
  all: "chip.all",
  kit: "chip.kit",
  phone: "chip.phone",
  tv: "chip.tv",
  appliance: "chip.appliance",
  joined: "chip.joined",
} as const satisfies Record<DropType, string>;

/** An empty chip's line. */
const EMPTY_KEY = { kit: "emptyKit", joined: "emptyJoined" } as const;

/** The chip in the URL (`?type=`), and a way to choose one (replaced: a chip is no history entry). */
function useType(signedIn: boolean): [DropType, (type: DropType) => void] {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const asked = typeFrom(params.get("type"));
  // Joined comes with a session: a guest's link to it shows All.
  const type = asked === "joined" && !signedIn ? "all" : asked;
  const choose = (next: DropType) => {
    const param = typeParam(next);
    router.replace(param === null ? pathname : `${pathname}?type=${param}`, { scroll: false });
  };
  return [type, choose];
}

/**
 * The Today heading's caption, today by the server's clock: "Wed, Dec 9 · Hidar 30" in en, "ረቡዕ፣ ኅዳር 30" in am (the
 * board: the Ethiopian date alone, as `useAddisDate`'s days).
 */
function useTodayCaption(nowMs: number): string {
  const t = useT("drops");
  const common = useT("common");
  const locale = useLocale();
  const formatDate = useFormatDate();
  const iso = new Date(nowMs).toISOString();
  const [year, month, day] = addisDay(iso).split("-").map(Number) as [number, number, number];
  const eth = toEthiopian({ year, month, day });
  const ethiopian = t("ethDay", {
    month: common(`ethMonth.${eth.month}` as "ethMonth.1"),
    day: String(eth.day),
  });
  return t("dateSub", {
    weekday: formatDate(iso, "weekday"),
    date: locale === "am" ? ethiopian : t("dateBoth", { date: formatDate(iso, "day"), ethiopian }),
  });
}

export function DropsScreen({ api = appApi, session = appSession }: DropsDeps) {
  // The shared lists' X-Server-Time sampler on this client before they are read (a cold start on /drops has it too).
  watchListClock(api);
  const common = useT("common");
  const states = useT("states");
  const online = useOnline();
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
        <main className="mx-auto flex max-w-md flex-col">
          {/* The list's first load failing (the G-state on screen), read out once, politely (F04 A8). */}
          <p role="status" className="sr-only">
            {firstLoadFailed(live) || firstLoadFailed(upcoming) ? common("errorTitle") : ""}
          </p>
          {online || (live.data === undefined && upcoming.data === undefined) ? null : (
            <Banner tone="offline" text={states("offTitle")} />
          )}
          <Page
            api={api}
            session={session}
            live={live}
            upcoming={upcoming}
            joinedPending={joined.pending}
            settled={settled}
            signedIn={signedIn}
            heard={heard}
          />
        </main>
      </HeardProvider>
    </LiveSlotsProvider>
  );
}

function Page({
  api,
  session,
  live,
  upcoming,
  joinedPending,
  settled,
  signedIn,
  heard,
}: {
  api: ApiClient;
  session: Session;
  live: List;
  upcoming: List;
  /** "Joined" is still unknown for a signed-in user: the cards and chips wait. */
  joinedPending: boolean;
  settled: boolean;
  signedIn: boolean;
  heard: Heard;
}) {
  const t = useT("drops");
  const etb = useFormatEtb();
  const offset = useHomeOffset();
  // The server's today (core-ts: the pong's offset, else the shared lists' X-Server-Time, else the phone's: plan D5),
  // checked on the shared minute ticker: the sections, the caption and the day words change only at Addis midnight, so
  // the page re-renders then, not every minute (review Q3).
  const nowMs = useNowSelect(60_000, (now) =>
    now === null
      ? null
      : addisDayStart(serverNowMs({ clientNowMs: now, serverOffsetMs: offset ?? 0 })),
  );
  const heardMap = useHeardMap(heard);
  const [type, setType] = useType(signedIn);
  const terms = useDefaultDrop(api).data;
  const winners = useQuery({ ...winnersQuery(api), enabled: settled && type === "all" });
  const liveId = useId();
  const scrollPending = useRef(false);
  const guest = settled && !signedIn;

  const pending = live.isPending || upcoming.isPending || joinedPending || nowMs === null;
  const slow = useSlow(pending && !live.isError && !upcoming.isError);
  const failed = firstLoadFailed(live) ? live : firstLoadFailed(upcoming) ? upcoming : null;
  const week: Week | null =
    pending || failed || nowMs === null
      ? null
      : weekOf(live.data?.items ?? [], upcoming.data?.items ?? [], { nowMs, heard: heardMap });

  const scrollToLive = () => {
    const section = document.getElementById(liveId);
    if (section) {
      const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? true;
      section.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    } else if (type !== "all") {
      // Live now is under another chip: back to All, then there.
      scrollPending.current = true;
      setType("all");
    }
  };
  useEffect(() => {
    if (scrollPending.current && type === "all" && document.getElementById(liveId)) {
      scrollPending.current = false;
      document.getElementById(liveId)?.scrollIntoView({ block: "start" });
    }
  });

  const header = (
    <>
      <DropsHeader
        liveCount={week ? week.live.length : null}
        onLive={scrollToLive}
        settled={settled}
        signedIn={signedIn}
        deps={{ api, session }}
      />
      {guest ? <GuestStrip /> : null}
    </>
  );

  if (failed) {
    const retry = () => {
      void live.refetch();
      void upcoming.refetch();
    };
    const busy = live.isFetching || upcoming.isFetching;
    return (
      <>
        {header}
        <div className="mt-s-9 px-page-x">
          {toProblem(failed.error).code === "NETWORK" ? (
            <States state="offline" onRetry={retry} retryBusy={busy} />
          ) : (
            <GenericError onRetry={retry} busy={busy} body={t("errorBody")} />
          )}
        </div>
      </>
    );
  }
  if (week === null || nowMs === null) {
    return (
      <>
        {header}
        <Loading slow={slow} />
      </>
    );
  }

  const shown = filterWeek(week, type);
  const drops = inView(shown);
  const chips = chipsOf(week, { signedIn });
  // A chip in the URL with nothing under it this week still shows, chosen (the empty-chip state), in its own place:
  // Kits after All, a category before Joined, Joined last (review D8: never off screen at the row's end).
  if (!chips.some((chip) => chip.type === type)) {
    const joinedAt = chips.findIndex((chip) => chip.type === "joined");
    const at = type === "kit" ? 1 : type === "joined" || joinedAt < 0 ? chips.length : joinedAt;
    chips.splice(at, 0, { type, count: 0 });
  }
  const settledLists = listSettled(live) && listSettled(upcoming);
  const nothing = inView(week).length === 0;
  const emptyChip = !nothing && drops.length === 0;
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
        {terms && trustShown(drops, terms) ? (
          <p className="mt-s-3 flex items-start gap-s-2 text-micro font-semibold text-text-2">
            <ShieldIcon className="size-4 shrink-0 text-green-text" />
            <span>
              {t("trust", {
                entry: noBreak(etb(terms.entryFeeSantim)),
                max: noBreak(etb(terms.maxSpendSantim)),
              })}
            </span>
          </p>
        ) : null}
        {nothing ? (
          <Empty line={t("nothing")} />
        ) : emptyChip ? (
          <Empty
            line={t(type in EMPTY_KEY ? EMPTY_KEY[type as keyof typeof EMPTY_KEY] : "emptyType")}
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
            listSettled={settledLists}
          />
        )}
        {type === "all" ? <JustEnded winners={winners.data?.items ?? []} /> : null}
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
  return (
    <main className="mx-auto flex max-w-md flex-col">
      <DropsHeader liveCount={null} onLive={noop} settled={false} signedIn={false} deps={{}} />
      <Loading slow={false} />
    </main>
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
