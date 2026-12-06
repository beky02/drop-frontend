"use client";

// "You pick the next prize" (F81) in its own chunk, loaded as Home renders: it sits under the kits and the winners, past
// the first screen at 360 × 800, so the route's first load (the 290 kB gate) carries only what shows first. A chunk that
// fails renders nothing and Home stays (LazyPart).
import { lazy } from "react";
import type { HomeDeps } from "../home-data";
import { LazyPart } from "../lazy-part";

const VotePart = lazy(() =>
  import("./vote-section").then((module) => ({ default: module.VoteSection })),
);

/** The vote once its chunk is in; nothing while it loads (it holds no place above anything). */
export function LazyVote(props: { guest: boolean; deps: HomeDeps }) {
  return (
    <LazyPart>
      <VotePart {...props} />
    </LazyPart>
  );
}
