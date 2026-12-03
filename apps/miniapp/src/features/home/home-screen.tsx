"use client";

// V2 Home (B1; the boards V2Home and V2HomeFirst; F26a), inside the shell's AppHeader and BottomNav: Get started on a
// first visit, Your drops, the stories, Live now and Starting soon as DropCards (the lobby view only, design-spec
// §2.7), and the latest winners. Every amount from the API; the live clocks through the cards' slots (at most 10 drops
// followed). A failed winners or Your drops read hides only that section; a failed list read is the G-state with its
// retry, announced politely (F04 A8).
import { dropsQuery, toProblem, type Schemas } from "@drop/api";
import { useT } from "@drop/i18n";
import { States } from "@drop/ui";
import { Banner, Button, EmptyState, Skeleton } from "@drop/ui/kit";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { useId, useSyncExternalStore } from "react";
import { GenericError } from "../../components/generic-error";
import { api as appApi, session as appSession } from "../../lib/api";
import { useSettledSession } from "../../lib/use-settled-session";
import { DropListCard } from "../drops/drop-card";
import { LiveSlotsProvider } from "../drops/live-slots";
import { useJoined, useSelectJoined } from "../drops/use-joined";
import { GetStarted, useShowsGetStarted } from "./get-started";
import type { HomeDeps } from "./home-data";
import { SectionHeader } from "./section-header";
import { StoriesRow } from "./stories-row";
import { useSlow } from "./use-slow";
import { WinnersStrip } from "./winners-strip";
import { YourDrops } from "./your-drops";

/** Upcoming cards on Home before "See all N drops" (the board's two; Drops lists them all). */
export const HOME_UPCOMING = 2;

type List = UseQueryResult<{ items: Schemas["DropSummary"][] }>;

/** A public list (token-less, B31) with "joined" put back from the user's own read (F64). */
function useList(
  tab: "live" | "upcoming",
  select: ReturnType<typeof useSelectJoined>,
  { api = appApi, session = appSession }: HomeDeps,
): List {
  const { settled } = useSettledSession(session);
  return useQuery({ ...dropsQuery(api, tab), enabled: settled, select });
}

const subscribeOnline = (listener: () => void) => {
  window.addEventListener("online", listener);
  window.addEventListener("offline", listener);
  return () => {
    window.removeEventListener("online", listener);
    window.removeEventListener("offline", listener);
  };
};

/** The phone's network state (`navigator.onLine`); online in the exported HTML. */
function useOnline() {
  return useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );
}

function Lists({
  live,
  upcoming,
  joinedPending,
}: {
  live: List;
  upcoming: List;
  /** "Joined" is still unknown for a signed-in user: the cards wait (no Join on a drop the user is in). */
  joinedPending: boolean;
}) {
  const t = useT("home");
  const drops = useT("drops");
  const states = useT("states");
  const liveId = useId();
  const soonId = useId();
  const pending = live.isPending || upcoming.isPending || joinedPending;
  const slow = useSlow(pending && !live.isError && !upcoming.isError);
  // A failed refetch keeps the loaded list (the offline banner says why): the G-state only without a list (review Q7).
  const failed =
    live.isError && live.data === undefined
      ? live
      : upcoming.isError && upcoming.data === undefined
        ? upcoming
        : null;

  if (failed) {
    const retry = () => {
      void live.refetch();
      void upcoming.refetch();
    };
    const busy = live.isFetching || upcoming.isFetching;
    return (
      <div className="mt-s-9">
        {toProblem(failed.error).code === "NETWORK" ? (
          <States state="offline" onRetry={retry} retryBusy={busy} />
        ) : (
          <GenericError onRetry={retry} busy={busy} />
        )}
      </div>
    );
  }
  if (pending) {
    return (
      <div className="mt-s-9 flex flex-col gap-s-7" aria-busy="true">
        {/* Above the cards, where it is seen (review D3). */}
        {slow ? (
          <p className="text-center text-body-s text-text-3">{states("loadingSlow")}</p>
        ) : null}
        <Skeleton variant="card" count={2} />
      </div>
    );
  }
  const liveDrops = live.data!.items;
  const soonDrops = upcoming.data!.items;
  if (liveDrops.length === 0 && soonDrops.length === 0) {
    return (
      <div className="mt-s-9">
        <EmptyState title={drops("endTitle")} body={drops("endSub")} />
      </div>
    );
  }
  return (
    <>
      {liveDrops.length > 0 ? (
        <section aria-labelledby={liveId} className="mt-s-9">
          <SectionHeader
            id={liveId}
            title={t("liveNow")}
            count={liveDrops.length}
            tone="live"
            seeAllHref="/drops/"
          />
          <ul className="mt-s-5 flex flex-col gap-s-7">
            {liveDrops.map((drop, i) => (
              <li key={drop.id}>
                <DropListCard drop={drop} priority={i === 0} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {soonDrops.length > 0 ? (
        <section aria-labelledby={soonId} className="mt-s-10">
          <SectionHeader
            id={soonId}
            title={t("soon")}
            count={soonDrops.length}
            seeAllHref="/drops/"
          />
          <ul className="mt-s-5 flex flex-col gap-s-7">
            {soonDrops.slice(0, HOME_UPCOMING).map((drop, i) => (
              <li key={drop.id}>
                <DropListCard drop={drop} priority={liveDrops.length === 0 && i === 0} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <div className="mt-s-7">
        <Button variant="secondary" href="/drops/">
          {t("allDrops", { count: liveDrops.length + soonDrops.length })}
        </Button>
      </div>
    </>
  );
}

export function HomeScreen(deps: HomeDeps) {
  const common = useT("common");
  const states = useT("states");
  const online = useOnline();
  const joined = useJoined({ api: deps.api ?? appApi, session: deps.session ?? appSession });
  const select = useSelectJoined(joined);
  const live = useList("live", select, deps);
  const upcoming = useList("upcoming", select, deps);
  const firstVisit = useShowsGetStarted(deps);
  return (
    <LiveSlotsProvider>
      <main className="mx-auto flex max-w-md flex-col px-page-x pt-s-5 pb-s-7">
        <h1 className="sr-only">{common("navHome")}</h1>
        {/* The list's first load failing, read out once, politely (F04 A8). */}
        <p role="status" className="sr-only">
          {live.isError || upcoming.isError ? common("errorTitle") : ""}
        </p>
        {/* Above a list that loaded; without one the offline G-state says it (review D6). */}
        {online || (live.data === undefined && upcoming.data === undefined) ? null : (
          <Banner tone="offline" text={states("offTitle")} />
        )}
        {firstVisit ? <GetStarted {...deps} /> : null}
        <YourDrops {...deps} />
        <div className="mt-s-7">
          <StoriesRow />
        </div>
        <Lists live={live} upcoming={upcoming} joinedPending={joined.pending} />
        <WinnersStrip {...deps} />
      </main>
    </LiveSlotsProvider>
  );
}
