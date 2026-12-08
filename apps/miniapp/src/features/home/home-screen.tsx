"use client";

// Home (V3, docs/drop-handoff-v3/; F77), inside the shell's header (and, signed in, its BottomNav):
// - a guest gets V3's guest Home (guest-home.tsx): the hero's slot (F78), Sign up free, "Live & coming up", "Start a
//   business" (F83's kits), the winners, the final card and the footer;
// - a signed-in player gets the greeting, Next up, Get started, Your drops, "Starting soon" (products), "Start a business"
//   (F83's kits) and the winners;
// - at 1024 px and wider, each gets the owner's desktop page in its own chunk: the guest's (F93), the signed-in one's
//   (F97: the greeting, Next up's wide card, Starting soon, the kits and vote, the winners).
// From 1024 px every loading moment is the desktop page's skeleton (F98): by CSS before the width or the session is known,
// then the chunks' holding and their own loading parts. Every amount from the API (rule 3); the live clocks through the cards' slots (at most 10 drops followed). A failed
// winners or Your drops read hides only that section; a failed list read is the G-state with its retry, announced
// politely (F04 A8). The same reads as before (F77 AC3, F83 AC4): the two public lists (kits split from products on the
// client, F83 plan D1), the winners, and signed in `/me`, `/me/drops` and the wallet (the shell's).
import { dropsQuery, type Schemas } from "@drop/api";
import { useT } from "@drop/i18n";
import { Banner, Skeleton } from "@drop/ui/kit";
import { useQuery } from "@tanstack/react-query";
import { useCallback } from "react";
import { api as appApi, session as appSession } from "../../lib/api";
import { useOnline } from "../../lib/use-online";
import { useSettledSession } from "../../lib/use-settled-session";
import { LiveSlotsProvider } from "../drops/live-slots";
import { useJoined, useSelectJoined } from "../drops/use-joined";
import type { DropList } from "./drop-list";
import { GuestHeader } from "./guest-header";
import { GuestHome } from "./guest-home";
import type { HomeDeps } from "./home-data";
import { onlyKits, onlyProducts } from "./kinds";
import { LazyDesktopHome } from "./desktop/desktop-home-lazy";
import { LazyDesktopSignedInHome } from "./desktop/desktop-signed-in-lazy";
import { useListClock } from "./server-offset";
import { SignedInHome } from "./signed-in-home";
import { useDesktopLayout, useDesktopLoading } from "../../shell/use-desktop";
import { GuestHomeSkeleton } from "./desktop/home-skeletons";

/** Every drop (the signed-in Home's Next up and greeting: plan D8). */
const allKinds = <P,>(page: P) => page;

/**
 * A public list (token-less, B31) with "joined" put back from the user's own read (F64), keeping only its products, only
 * its kits, or all (F83 plan D1): the same query each way, so the kits cost no read.
 */
function useList(
  tab: "live" | "upcoming",
  kind: "product" | "kit" | "all",
  select: ReturnType<typeof useSelectJoined>,
  { api = appApi, session = appSession }: HomeDeps,
): DropList {
  const { settled } = useSettledSession(session);
  const pick = kind === "kit" ? onlyKits : kind === "product" ? onlyProducts : allKinds;
  const selectKind = useCallback(
    (page: { items: Schemas["DropSummary"][]; nextCursor: string | null }) => pick(select(page)),
    [pick, select],
  );
  return useQuery({ ...dropsQuery(api, tab), enabled: settled, select: selectKind });
}

/** While the session starts: nothing read yet, the cards' shape. */
function Pending() {
  return (
    <div className="mt-s-9 flex flex-col gap-s-7" aria-busy="true">
      <Skeleton variant="card" count={2} />
    </div>
  );
}

export function HomeScreen(deps: HomeDeps) {
  // Before the lists are read: their token-less answers give a guest the server's clock (F83 plan D7).
  useListClock(deps.api ?? appApi);
  const common = useT("common");
  const states = useT("states");
  const online = useOnline();
  const { settled, signedIn } = useSettledSession(deps.session ?? appSession);
  const joined = useJoined({ api: deps.api ?? appApi, session: deps.session ?? appSession });
  const select = useSelectJoined(joined);
  const guest = settled && !signedIn;
  // At 1024 px and wider a settled guest gets the owner's desktop page (F93) and a signed-in player theirs (F97), each its
  // own chunk; narrower, the phone layout (in the shell's 480 px column from 600 px), as everyone once a desktop chunk
  // failed on this visit (F94 D19).
  const desktop = useDesktopLayout();
  const desktopLoading = useDesktopLoading();
  // Products for the lists and the hero, kits for their row (F83); signed in, every drop too, for Next up and the
  // greeting (a joined kit's waiting step: plan D8). Two reads in all: the same two queries, each kept its own way.
  const live = useList("live", "product", select, deps);
  const upcoming = useList("upcoming", "product", select, deps);
  const liveKits = useList("live", "kit", select, deps);
  const upcomingKits = useList("upcoming", "kit", select, deps);
  const liveAll = useList("live", "all", select, deps);
  const upcomingAll = useList("upcoming", "all", select, deps);
  const kits = { live: liveKits, upcoming: upcomingKits };
  const notice = (
    <>
      {/* The list's first load failing, read out once, politely (F04 A8). */}
      <p role="status" className="sr-only">
        {live.isError || upcoming.isError ? common("errorTitle") : ""}
      </p>
      {/* Above a list that loaded; without one the offline G-state says it (review D6). */}
      {online || (live.data === undefined && upcoming.data === undefined) ? null : (
        <Banner tone="offline" text={states("offTitle")} />
      )}
    </>
  );
  const phoneGuest = (
    <>
      <GuestHeader deps={deps} />
      <main className="mx-auto flex max-w-md flex-col px-page-x pt-s-5 pb-s-7">
        <h1 className="sr-only">{common("navHome")}</h1>
        {notice}
        <GuestHome live={live} upcoming={upcoming} kits={kits} deps={deps} />
      </main>
    </>
  );
  const every = { live: liveAll, upcoming: upcomingAll };
  const signedInHome = (
    <SignedInHome
      live={live}
      upcoming={upcoming}
      kits={kits}
      every={every}
      joinedPending={joined.pending}
      deps={deps}
    />
  );
  if (settled && signedIn && desktop) {
    return (
      <LiveSlotsProvider>
        <LazyDesktopSignedInHome
          live={live}
          upcoming={upcoming}
          kits={kits}
          every={every}
          joinedPending={joined.pending}
          deps={deps}
          notice={notice}
          fallback={
            <main className="mx-auto flex max-w-md flex-col px-page-x pt-s-5 pb-s-7">
              <h1 className="sr-only">{common("navHome")}</h1>
              {notice}
              {signedInHome}
            </main>
          }
        />
      </LiveSlotsProvider>
    );
  }
  if (guest && desktop) {
    return (
      <LiveSlotsProvider>
        <LazyDesktopHome
          live={live}
          upcoming={upcoming}
          kits={kits}
          deps={deps}
          notice={notice}
          fallback={phoneGuest}
        />
      </LiveSlotsProvider>
    );
  }
  // While the session starts: from 1024 px the desktop guest Home's skeleton by CSS, the phone's loading hidden there (F98
  // plan D2, D6: in the exported HTML neither the width nor the visitor is known). A phone draws its own alone.
  const desktopShape = !settled && desktopLoading;
  return (
    <LiveSlotsProvider>
      {/* A guest's header is Home's own (the shell draws none for a guest here: F77 D6). */}
      {guest ? <GuestHeader deps={deps} /> : null}
      <main
        className={`mx-auto flex max-w-md flex-col px-page-x pt-s-5 pb-s-7 ${desktopShape ? "lg:hidden" : ""}`}
      >
        <h1 className="sr-only">{common("navHome")}</h1>
        {notice}
        {!settled ? (
          // The session is still starting: nothing is read yet (an anonymous answer would lack "joined").
          <Pending />
        ) : signedIn ? (
          signedInHome
        ) : (
          <GuestHome live={live} upcoming={upcoming} kits={kits} deps={deps} />
        )}
      </main>
      {desktopShape ? (
        <div className="hidden lg:block">
          <GuestHomeSkeleton />
        </div>
      ) : null}
    </LiveSlotsProvider>
  );
}
