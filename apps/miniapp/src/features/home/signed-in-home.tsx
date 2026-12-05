"use client";

// The signed-in Home (V3, FRONTEND §4; F77, F80): the greeting, Next up, Get started on a first visit, Your drops,
// "Starting soon" with V3's cards, and the winners (F83's kits and F81's vote slot in later). Get started is its own
// chunk, loaded only on a first visit.
import { useT } from "@drop/i18n";
import { lazy } from "react";
import { HomeDropList, type DropList } from "./drop-list";
import { Greeting } from "./greeting";
import { LazyPart } from "./lazy-part";
import { useShowsGetStarted } from "./shows-get-started";
import type { HomeDeps } from "./home-data";
import { WinnersStrip } from "./winners-strip";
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
      <Greeting live={live} deps={deps} />
      <LazyPart>
        <NextUp live={live} upcoming={upcoming} joinedPending={joinedPending} deps={deps} />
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
      />
      <WinnersStrip {...deps} />
    </>
  );
}
