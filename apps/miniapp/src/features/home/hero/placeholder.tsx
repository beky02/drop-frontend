"use client";

// The hero's place before its chunk and its reads are in (FRONTEND §9: "hero shows a static first slide skeleton at the
// fixed height"): the board's height at 360 px, so the button row below moves at most once. Its own module: Home's
// first load carries it, not the hero.
import { Skeleton } from "@drop/ui/kit";

/** The board's hero height at 360 px (FRONTEND §3.2), the viewport's 6 px above and below, and the 48 px dot row. */
const BOARD_HEIGHT = 404 + 12 + 48;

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
