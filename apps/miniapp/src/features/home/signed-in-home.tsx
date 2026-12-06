"use client";

// The signed-in Home (V3, FRONTEND §4; F77, F80, F83): the greeting, Next up, Get started on a first visit, Your drops,
// "Starting soon" with V3's cards (products), "Start a business" (the kits), the vote (F81) and the winners. Next up and the greeting read every drop, kits included: a joined kit's waiting step (F83 plan D8). Get
// started is its own chunk, loaded only on a first visit.
import { useT } from "@drop/i18n";
import { lazy } from "react";
import { api as appApi } from "../../lib/api";
import { HomeDropList, type DropList } from "./drop-list";
import type { HomeKits } from "./guest-home";
import { LazyKitsRow } from "./kits-row-lazy";
import { Greeting } from "./greeting";
import { LazyPart } from "./lazy-part";
import { useShowsGetStarted } from "./shows-get-started";
import type { HomeDeps } from "./home-data";
import { WinnersStrip } from "./winners-strip";
import { LazyVote } from "./vote/vote-lazy";
import { YourDrops } from "./your-drops";

// Next up is signed-in only and its own chunk too (the route's 290 kB gate). Of another route's first load it shares only
// my-drops/use-overdue (`/me/drops`, far under the gate); the claim rule is restated so it shares nothing with `/me`.
// It shows once its reads have answered, so the chunk loads alongside them.
const NextUp = lazy(() =>
  import("./next-up/next-up").then((module) => ({ default: module.NextUp })),
);
const GetStarted = lazy(() =>
  import("./get-started").then((module) => ({ default: module.GetStarted })),
);

export function SignedInHome({
  live,
  upcoming,
  kits,
  every,
  joinedPending,
  deps,
}: {
  /** Products only (kinds.ts): Starting soon. */
  live: DropList;
  upcoming: DropList;
  /** The kits, for "Start a business". */
  kits: HomeKits;
  /** Every drop, kits included: Next up and the greeting. */
  every: HomeKits;
  joinedPending: boolean;
  deps: HomeDeps;
}) {
  const t = useT("home");
  const firstVisit = useShowsGetStarted(deps);
  return (
    <>
      <Greeting live={every.live} deps={deps} />
      <LazyPart>
        <NextUp
          live={every.live}
          upcoming={every.upcoming}
          joinedPending={joinedPending}
          deps={deps}
        />
      </LazyPart>
      {firstVisit ? (
        <LazyPart>
          <GetStarted {...deps} />
        </LazyPart>
      ) : null}
      <YourDrops {...deps} />
      <HomeDropList
        title={t("soon")}
        live={live}
        upcoming={upcoming}
        joinedPending={joinedPending}
        guest={false}
        alsoCounted={kits}
      />
      <LazyKitsRow
        live={kits.live}
        upcoming={kits.upcoming}
        guest={false}
        api={deps.api ?? appApi}
      />
      <LazyVote guest={false} deps={deps} />
      <WinnersStrip {...deps} />
    </>
  );
}
