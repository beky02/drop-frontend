"use client";

// The hero's place before its chunk and its reads are in (FRONTEND §9: "hero shows a static first slide skeleton at the
// fixed height"): the board's height at 360 px, so the button row below moves at most once. Its own module: Home's
// first load carries it, not the hero.
import { Skeleton } from "@drop/ui/kit";

/** The poster slide's height at 360 px (F85), the viewport's 6 px above and below, and the dot row's 4 + 6 + 2 (F86). */
const BOARD_HEIGHT = 338 + 12 + 12;

export function HeroPlaceholder() {
  return (
    <div
      aria-busy="true"
      className="flex flex-col justify-center"
      style={{ minHeight: BOARD_HEIGHT }}
    >
      <Skeleton variant="card" count={1} />
    </div>
  );
}
