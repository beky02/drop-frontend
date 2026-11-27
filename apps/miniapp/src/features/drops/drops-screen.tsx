"use client";

// The Drops tab (G1; the board V2Drops; F26b), in the shell's titled AppHeader: the sub line priced from the cheapest
// open drop (the owner, 27 Nov), the chips with their counts, the count line and the one sort, then Live now and
// Starting soon on F26a's cards, and the end card. States as Home: loading (slow note), error and offline G-states
// announced politely, the offline banner over a loaded list, an empty filter.
import { dropsQuery, toProblem, type ApiClient, type Schemas } from "@drop/api";
import { useFormatEtb, useT } from "@drop/i18n";
import { States, useNow } from "@drop/ui";
import { Banner, EmptyState, FilterChips, Skeleton } from "@drop/ui/kit";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { useId, useSyncExternalStore } from "react";
import { GenericError } from "../../components/generic-error";
import { api as appApi, session as appSession } from "../../lib/api";
import type { Session } from "../../lib/session";
import { useSettledSession } from "../../lib/use-settled-session";
import { ShellLink } from "../../shell/shell-link";
import { useSlow } from "../home/use-slow";
import { cheapestOpenFeeSantim } from "./cheapest-fee";
import { DropListCard } from "./drop-card";
import { filterOptions, matches, ordered, type DropsFilter } from "./drops-filter";
import { useDropsUi } from "./drops-ui";
import { EndCard } from "./end-card";
import { LiveSlotsProvider, useLiveSlots } from "./live-slots";

export interface DropsDeps {
  api?: ApiClient;
  session?: Session;
}

type List = UseQueryResult<{ items: Schemas["DropSummary"][] }>;

const subscribeOnline = (listener: () => void) => {
  window.addEventListener("online", listener);
  window.addEventListener("offline", listener);
  return () => {
    window.removeEventListener("online", listener);
    window.removeEventListener("offline", listener);
  };
};

/** The phone's network state; online in the exported HTML. */
function useOnline() {
  return useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );
}

const isRunning = (drop: Schemas["DropSummary"]) =>
  drop.status === "LIVE" || drop.status === "PAUSED";

function Body({ live, upcoming, signedIn }: { live: List; upcoming: List; signedIn: boolean }) {
  const t = useT("drops");
  const states = useT("states");
  const etb = useFormatEtb();
  const slots = useLiveSlots();
  const now = useNow(60_000);
  const chosen = useDropsUi((state) => state.filter);
  const setFilter = useDropsUi((state) => state.setFilter);
  const liveId = useId();
  const soonId = useId();
  const pending = live.isPending || upcoming.isPending;
  const slow = useSlow(pending && !live.isError && !upcoming.isError);
  // A failed refetch keeps the loaded list (the banner says why): the G-state only without one.
  const failed =
    live.isError && live.data === undefined
      ? live
      : upcoming.isError && upcoming.data === undefined
        ? upcoming
        : null;

  const liveDrops = live.data?.items ?? [];
  const soonDrops = upcoming.data?.items ?? [];
  // "Today" by the server's clock: the phone's now plus the offset a followed drop saw (plan D4).
  const serverNowMs = (now ?? 0) + (slots.offsetMs() ?? 0);
  const options = filterOptions(liveDrops, soonDrops, { signedIn, serverNowMs });
  const filter: DropsFilter = options.some((option) => option.value === chosen) ? chosen : "all";
  const cheapest = cheapestOpenFeeSantim([...liveDrops, ...soonDrops]);

  const how = (
    // 16 px of inline padding above and below: a 48 px target without moving the line.
    <ShellLink href="/how-it-works/" className="py-4 font-bold text-link focus-ring">
      {t("howLink")}
      <span aria-hidden="true">&nbsp;›</span>
    </ShellLink>
  );
  // The price of joining from the cheapest open drop; none loaded: no line, the link alone (the owner, 27 Nov).
  const sub = (
    <p className="mt-s-2 text-caption text-text-3">
      {cheapest === null ? null : <>{t("sub", { entry: etb(cheapest).replace(/ /g, " ") })} </>}
      {how}
    </p>
  );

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
      <>
        {sub}
        <div className="mt-s-9 flex flex-col gap-s-7" aria-busy="true">
          {slow ? (
            <p className="text-center text-body-s text-text-3">{states("loadingSlow")}</p>
          ) : null}
          <Skeleton variant="card" count={2} />
        </div>
      </>
    );
  }

  const shown = ordered(liveDrops, soonDrops).filter((drop) => matches(drop, filter, serverNowMs));
  const shownLive = shown.filter(isRunning);
  const shownSoon = shown.filter((drop) => !isRunning(drop));
  const labels: Record<DropsFilter, string> = {
    all: t("filter.all"),
    live: t("filter.live"),
    joined: t("filter.joined"),
    today: t("filter.today"),
    "category:PHONE": t("category.PHONE"),
    "category:TV": t("category.TV"),
  };
  return (
    <>
      {sub}
      <div className="-mx-page-x mt-s-3 px-page-x">
        <FilterChips
          label={t("filterLabel")}
          value={filter}
          onChange={(value) => setFilter(value as DropsFilter)}
          options={options.map(({ value, count }) => ({ value, label: labels[value], count }))}
        />
      </div>
      <div className="mt-s-5 flex min-h-6 items-center justify-between gap-s-3">
        <p className="text-caption text-text-3">{t("count", { count: shown.length })}</p>
        <p className="text-caption font-bold text-text">{t("sort")}</p>
      </div>
      {shown.length === 0 ? (
        <div className="mt-s-9">
          <EmptyState title={t("endTitle")} body={t("endSub")} />
        </div>
      ) : (
        <>
          {shownLive.length > 0 ? (
            <section aria-labelledby={liveId} className="mt-s-8">
              <h2 id={liveId} className="text-h3 text-text">
                {t("liveNow")}
              </h2>
              <ul className="mt-s-5 flex flex-col gap-s-7">
                {shownLive.map((drop, i) => (
                  <li key={drop.id}>
                    <DropListCard drop={drop} priority={i === 0} />
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          {shownSoon.length > 0 ? (
            <section aria-labelledby={soonId} className="mt-s-10">
              <h2 id={soonId} className="text-h3 text-text">
                {t("soon")}
              </h2>
              <ul className="mt-s-5 flex flex-col gap-s-7">
                {shownSoon.map((drop, i) => (
                  <li key={drop.id}>
                    <DropListCard drop={drop} priority={shownLive.length === 0 && i === 0} />
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </>
      )}
      <EndCard />
    </>
  );
}

export function DropsScreen({ api = appApi, session = appSession }: DropsDeps) {
  const common = useT("common");
  const states = useT("states");
  const online = useOnline();
  const { settled, signedIn } = useSettledSession(session);
  const live = useQuery({ ...dropsQuery(api, "live", signedIn), enabled: settled });
  const upcoming = useQuery({ ...dropsQuery(api, "upcoming", signedIn), enabled: settled });
  return (
    <LiveSlotsProvider>
      <main className="mx-auto flex max-w-md flex-col px-page-x pt-s-2 pb-s-7">
        {/* The list's first load failing, read out once, politely (F04 A8). */}
        <p role="status" className="sr-only">
          {live.isError || upcoming.isError ? common("errorTitle") : ""}
        </p>
        {online || (live.data === undefined && upcoming.data === undefined) ? null : (
          <Banner tone="offline" text={states("offTitle")} />
        )}
        <Body live={live} upcoming={upcoming} signedIn={signedIn} />
      </main>
    </LiveSlotsProvider>
  );
}
