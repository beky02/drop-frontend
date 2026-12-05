"use client";

// The signed-in Home (V3, FRONTEND §4; F77, F80): the greeting, Next up, Get started on a first visit, Your drops,
// "Starting soon" with V3's cards, and the winners (F83's kits and F81's vote slot in later). Get started is its own
// chunk, loaded only on a first visit (the route's 290 kB gate).
import { useT } from "@drop/i18n";
import { lazy } from "react";
import { HomeDropList, type DropList } from "./drop-list";
import { Greeting } from "./greeting";
import { LazyPart } from "./lazy-part";
import { useShowsGetStarted } from "./shows-get-started";
import type { HomeDeps } from "./home-data";
import { NextUp } from "./next-up/next-up";
import { WinnersStrip } from "./winners-strip";
import { YourDrops } from "./your-drops";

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
      <NextUp live={live} upcoming={upcoming} joinedPending={joinedPending} deps={deps} />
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
