"use client";

// The desktop practice pages' chunk (F110; F100's, F107's and F109's way): loaded only at 1024 px and wider (the steps
// and the free round mount it by `useDesktopLayout`, inside one lazy boundary with the phone page as its fallback), so
// no route's first load carries the desktop pages (the 300 kB gate) and a phone fetches none of it.
import { lazy } from "react";
import type { RoomModel } from "../round-parts";
import type { PickGroup, TourModel } from "../tour-screen";

/** What the desktop page draws: a step around the round (its model from tour-screen), or the free round itself. */
export type DesktopPracticeView =
  { kind: "tour"; model: TourModel } | { kind: "room"; model: RoomModel };

const DesktopPractice = lazy(() =>
  import("./desktop-practice").then((module) => ({ default: module.DesktopPractice })),
);

export interface DesktopPracticeProps {
  view: DesktopPracticeView;
  /** The quiz's choices' group (a step's own ref, on its own: usePick); none in the free round. */
  group?: PickGroup;
}

export function LazyDesktopPractice(props: DesktopPracticeProps) {
  return <DesktopPractice {...props} />;
}
