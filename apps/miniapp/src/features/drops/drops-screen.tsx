"use client";

// The Drops tab (G1; the board V2Drops; F26b), in the shell's titled AppHeader: the sub line priced from the cheapest
// open drop (the owner, 27 Nov), the chips with their counts, the count line and the one sort, then Live now and
// Starting soon on F26a's cards, and the end card. States as Home: loading (slow note), error and offline G-states
// announced politely, the offline banner over a loaded list, an empty filter (the end card alone).
import { dropsQuery, toProblem, type ApiClient, type Schemas } from "@drop/api";
import { serverNowMs } from "@drop/core-ts";
import { useFormatEtb, useT } from "@drop/i18n";
import { States, noBreak, useNow } from "@drop/ui";
import { Banner, FilterChips, Skeleton } from "@drop/ui/kit";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { memo, useId } from "react";
import { GenericError } from "../../components/generic-error";
import { api as appApi, session as appSession } from "../../lib/api";
import type { Session } from "../../lib/session";
import { useSession } from "../../lib/session-gate";
import { useOnline } from "../../lib/use-online";
import { useSettledSession } from "../../lib/use-settled-session";
import { ShellLink } from "../../shell/shell-link";
import { useSlow } from "../home/use-slow";
import { cheapestOpenFeeSantim } from "./cheapest-fee";
import { DropListCard } from "./drop-card";
import { stillToPlay } from "./ended-statuses";
import { listSettled } from "./live-clock";
import {
  filterOptions,
  isRunning,
  matches,
  merged,
  ordered,
  type DropsFilter,
} from "./drops-filter";
import { useDropsUi } from "./drops-ui";
import { EndCard } from "./end-card";
import { LiveSlotsProvider, useServerOffset } from "./live-slots";
import { useJoined, useSelectJoined } from "./use-joined";

export interface DropsDeps {
  api?: ApiClient;
  session?: Session;
}

type List = UseQueryResult<{ items: Schemas["DropSummary"][] }>;

/** The cards re-render with their drop, not with the list's minute tick (review Q5). */
const Card = memo(DropListCard);

/** A list whose first load failed (a failed refetch keeps the loaded list; the banner says why). */
const firstLoadFailed = (list: List) => list.isError && list.data === undefined;

/** The board's sort mark (15 px up and down arrows): decorative, the label says it. */
function SortIcon() {
  return (
    <svg
      aria-hidden="true"
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4" />
    </svg>
  );
}

function Body({
  live,
  upcoming,
  joinedPending,
  signedIn,
  identity,
}: {
  live: List;
  upcoming: List;
  /** "Joined" is still unknown for a signed-in user: the cards, chips and the cheapest fee wait. */
  joinedPending: boolean;
  signedIn: boolean;
  identity: number;
}) {
  const t = useT("drops");
  const states = useT("states");
  const etb = useFormatEtb();
  const offset = useServerOffset();
  const now = useNow(60_000);
  // The chip chosen by this identity; another one (a hand-over) starts on All (review Q7).
  const chosen = useDropsUi((state) => (state.identity === identity ? state.filter : "all"));
  const setFilter = useDropsUi((state) => state.setFilter);
  const liveId = useId();
  const soonId = useId();
  const pending = live.isPending || upcoming.isPending || joinedPending;
  const slow = useSlow(pending && !live.isError && !upcoming.isError);
  const failed = firstLoadFailed(live) ? live : firstLoadFailed(upcoming) ? upcoming : null;

  // An ended drop's row (an event's status in the cache) is no card, nor counted (F75b).
  const liveDrops = (live.data?.items ?? []).filter(stillToPlay);
  const soonDrops = (upcoming.data?.items ?? []).filter(stillToPlay);
  // "Today" by the server's clock: the offset a followed drop's pong gave, phone time before any (plan D4); no time
  // yet, nothing is today.
  const serverNow =
    now === null ? null : serverNowMs({ clientNowMs: now, serverOffsetMs: offset ?? 0 });
  const options = filterOptions(liveDrops, soonDrops, { signedIn, serverNowMs: serverNow });
  const filter: DropsFilter = options.some((option) => option.value === chosen) ? chosen : "all";
  const cheapest = cheapestOpenFeeSantim(merged(liveDrops, soonDrops));

  const how = (
    // 16 px of inline padding above and below: a 48 px target without moving the line.
    <ShellLink href="/how-it-works/" className="py-4 font-bold text-link focus-ring">
      {t("howLink")}
      <span aria-hidden="true">&nbsp;›</span>
    </ShellLink>
  );
  // The price of joining from the cheapest open drop, once both lists are in (review M3). None open, or the cheapest
  // free: no line, the link alone (the owner, 27 Nov; "Pay ETB 0" is never shown, review M1).
  const sub = (priced: boolean) => (
    <p className="mt-s-2 text-caption text-text-3">
      {priced && cheapest !== null && cheapest > 0 ? (
        <>{t("sub", { entry: noBreak(etb(cheapest)) })} </>
      ) : null}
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
        {sub(false)}
        <div className="mt-s-9 flex flex-col gap-s-7" aria-busy="true">
          {slow ? (
            <p className="text-center text-body-s text-text-3">{states("loadingSlow")}</p>
          ) : null}
          <Skeleton variant="card" count={2} />
        </div>
      </>
    );
  }

  const shown = ordered(liveDrops, soonDrops).filter((drop) => matches(drop, filter, serverNow));
  // Both lists are shown merged: a live card waits while either is read again because it was out of date (F75b).
  const settled = listSettled(live) && listSettled(upcoming);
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
      {sub(true)}
      {/* The row runs to the screen's edges, as the board's (review D3). */}
      <FilterChips
        className="-mx-page-x mt-s-3 px-page-x"
        label={t("filterLabel")}
        value={filter}
        onChange={(value) => setFilter(value as DropsFilter, identity)}
        options={options.map(({ value, count }) => ({ value, label: labels[value], count }))}
      />
      {/* 14 px below the pill: the button's 6 px under it plus 8 (review D4). */}
      <div className="mt-s-3 flex min-h-6 items-center justify-between gap-s-3">
        <p className="text-caption text-text-3">{t("count", { count: shown.length })}</p>
        <p className="flex items-center gap-s-2 text-caption font-bold text-text">
          <SortIcon />
          {t("sort")}
        </p>
      </div>
      {/* An empty filter: the end card alone says it, once (plan D6; review D1). */}
      {shownLive.length > 0 ? (
        <section aria-labelledby={liveId} className="mt-s-8">
          <h2 id={liveId} className="text-h3 text-text">
            {t("liveNow")}
          </h2>
          <ul className="mt-s-5 flex flex-col gap-s-7">
            {shownLive.map((drop, i) => (
              <li key={drop.id} className="empty:hidden">
                <Card drop={drop} priority={i === 0} listSettled={settled} />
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
              <li key={drop.id} className="empty:hidden">
                <Card
                  drop={drop}
                  priority={shownLive.length === 0 && i === 0}
                  listSettled={settled}
                />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <EndCard />
    </>
  );
}

export function DropsScreen({ api = appApi, session = appSession }: DropsDeps) {
  const common = useT("common");
  const states = useT("states");
  const online = useOnline();
  const { identity } = useSession(session);
  const { settled, signedIn } = useSettledSession(session);
  // The public lists (token-less, B31) with "joined" from the user's own read (F64).
  const joined = useJoined({ api, session });
  const select = useSelectJoined(joined);
  const live = useQuery({ ...dropsQuery(api, "live"), enabled: settled, select });
  const upcoming = useQuery({ ...dropsQuery(api, "upcoming"), enabled: settled, select });
  return (
    <LiveSlotsProvider>
      <main className="mx-auto flex max-w-md flex-col px-page-x pt-s-2 pb-s-7">
        {/* The list's first load failing (the G-state on screen), read out once, politely (F04 A8; review Q11). */}
        <p role="status" className="sr-only">
          {firstLoadFailed(live) || firstLoadFailed(upcoming) ? common("errorTitle") : ""}
        </p>
        {online || (live.data === undefined && upcoming.data === undefined) ? null : (
          <Banner tone="offline" text={states("offTitle")} />
        )}
        <Body
          live={live}
          upcoming={upcoming}
          joinedPending={joined.pending}
          signedIn={signedIn}
          identity={identity}
        />
      </main>
    </LiveSlotsProvider>
  );
}
