"use client";

// Home (V3, docs/drop-handoff-v3/; F77), inside the shell's header (and, signed in, its BottomNav):
// - a guest gets V3's guest Home (guest-home.tsx): the hero's slot (F78), Sign up free, "Live & coming up", the winners,
//   the final card and the footer;
// - a signed-in player keeps Get started and Your drops until F80, then "Starting soon" with V3's cards and the winners.
// Every amount from the API (rule 3); the live clocks through the cards' slots (at most 10 drops followed). A failed
// winners or Your drops read hides only that section; a failed list read is the G-state with its retry, announced
// politely (F04 A8). The same reads as before (F77 AC3): the two public lists, the winners, and signed in `/me`,
// `/me/drops` and the wallet (the shell's).
import { dropsQuery } from "@drop/api";
import { useT } from "@drop/i18n";
import { Banner, Skeleton } from "@drop/ui/kit";
import { useQuery } from "@tanstack/react-query";
import { api as appApi, session as appSession } from "../../lib/api";
import { useOnline } from "../../lib/use-online";
import { useSettledSession } from "../../lib/use-settled-session";
import { LiveSlotsProvider } from "../drops/live-slots";
import { useJoined, useSelectJoined } from "../drops/use-joined";
import { HomeDropList, type DropList } from "./drop-list";
import { GetStarted, useShowsGetStarted } from "./get-started";
import { GuestHome } from "./guest-home";
import type { HomeDeps } from "./home-data";
import { WinnersStrip } from "./winners-strip";
import { YourDrops } from "./your-drops";

/** A public list (token-less, B31) with "joined" put back from the user's own read (F64). */
function useList(
  tab: "live" | "upcoming",
  select: ReturnType<typeof useSelectJoined>,
  { api = appApi, session = appSession }: HomeDeps,
): DropList {
  const { settled } = useSettledSession(session);
  return useQuery({ ...dropsQuery(api, tab), enabled: settled, select });
}

/** The signed-in Home until F80: Get started (first visit), Your drops, Starting soon, the winners. */
function SignedInHome({
  live,
  upcoming,
  joinedPending,
  deps,
}: {
  live: DropList;
  upcoming: DropList;
  joinedPending: boolean;
  deps: HomeDeps;
}) {
  const t = useT("home");
  const firstVisit = useShowsGetStarted(deps);
  return (
    <>
      {firstVisit ? <GetStarted {...deps} /> : null}
      <YourDrops {...deps} />
      <HomeDropList
        title={t("soon")}
        live={live}
        upcoming={upcoming}
        joinedPending={joinedPending}
        guest={false}
      />
      <WinnersStrip {...deps} />
    </>
  );
}

export function HomeScreen(deps: HomeDeps) {
  const common = useT("common");
  const states = useT("states");
  const online = useOnline();
  const { settled, signedIn } = useSettledSession(deps.session ?? appSession);
  const joined = useJoined({ api: deps.api ?? appApi, session: deps.session ?? appSession });
  const select = useSelectJoined(joined);
  const live = useList("live", select, deps);
  const upcoming = useList("upcoming", select, deps);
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
        {!settled ? (
          // The session is still starting: nothing is read yet (an anonymous answer would lack "joined").
          <div className="mt-s-9 flex flex-col gap-s-7" aria-busy="true">
            <Skeleton variant="card" count={2} />
          </div>
        ) : signedIn ? (
          <SignedInHome
            live={live}
            upcoming={upcoming}
            joinedPending={joined.pending}
            deps={deps}
          />
        ) : (
          <GuestHome live={live} upcoming={upcoming} deps={deps} />
        )}
      </main>
    </LiveSlotsProvider>
  );
}
