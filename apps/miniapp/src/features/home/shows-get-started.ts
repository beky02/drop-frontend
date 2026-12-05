"use client";

// Whether Home shows Get started (F26a), apart from the card itself (get-started.tsx), which signed-in-home.tsx loads in
// its own chunk only on a first visit (F77: the route's 290 kB gate).
import { ROUTES } from "../../routes";
import { usePracticeDone } from "../practice/practice-done";
import { useMe, type HomeDeps } from "./home-data";

/** Whether `/me` says this is a first visit with the card still wanted (false while `/me` or onboarding is unknown). */
export function useShowsGetStarted(deps: HomeDeps) {
  const me = useMe(deps);
  const practiced = usePracticeDone();
  const onboarding = me.data?.onboarding;
  return (
    onboarding !== undefined &&
    !onboarding.dropJoined &&
    !onboarding.checklistHidden &&
    // Every step done (2 of 2): no card, Home as a return.
    !(PRACTICE_READY && practiced)
  );
}

/** Step 2 waits for the real practice screen (F35 gives `/practice` its `headingKey`), as Me's row. */
export const PRACTICE_READY = ROUTES.some(
  (route) => route.path === "/practice" && "headingKey" in route,
);
