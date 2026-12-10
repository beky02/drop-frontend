"use client";

// The desktop practice pages' chunk (F110; F100's, F107's and F109's way): loaded only at 1024 px and wider (every
// practice page mounts it through `PracticeLayout`, inside one lazy boundary with the phone page as its fallback), so no
// route's first load carries the desktop pages (the 300 kB gate) and a phone fetches none of it.
import { lazy, type ReactNode } from "react";
import { LazyBoundary } from "../../../components/lazy-boundary";
import { reportDesktopFailure, useDesktopFailed } from "../../../shell/desktop-pages";
import { useDesktopLayout, useDesktopLoading } from "../../../shell/use-desktop";
import type { DoneModel } from "../done-parts";
import type { TourStep } from "../lesson-data";
import type { LessonModel, PickGroup } from "../lesson-parts";
import type { RoomModel } from "../round-parts";
import { PracticeSkeleton } from "./practice-skeleton";

/** What the desktop page draws: a lesson, Done (Practice again in place when the round draws it), or the free round. */
export type DesktopPracticeView =
  | { kind: "lesson"; model: LessonModel }
  | { kind: "done"; model: DoneModel; onAgain?: (() => void) | undefined }
  | { kind: "room"; model: RoomModel };

const DesktopPractice = lazy(() =>
  import("./desktop-practice").then((module) => ({ default: module.DesktopPractice })),
);

export interface DesktopPracticeProps {
  view: DesktopPracticeView;
  /** The quiz's choices' group (the lesson's own ref, on its own: usePick); none elsewhere. */
  group?: PickGroup | undefined;
}

/**
 * A practice page at its width. From 1024 px the desktop page (its skeleton while the chunk loads); below, and before
 * the width is known, the phone page, hidden from 1024 px with the skeleton beside it (the exported HTML is
 * desktop-shaped from the first paint). After a desktop chunk failed, the phone page at every width. The state lives
 * above this switch, so a resize across 1024 px keeps it.
 */
export function PracticeLayout({
  view,
  group,
  skeleton,
  phone,
}: DesktopPracticeProps & {
  /** The skeleton's shape: the step's, or the free round's. */
  skeleton: TourStep | "live";
  /** The phone page; `hidden` hides it from 1024 px. */
  phone: (hidden: boolean) => ReactNode;
}) {
  const desktop = useDesktopLayout();
  const failed = useDesktopFailed();
  const loading = useDesktopLoading();
  if (desktop) {
    return (
      <LazyBoundary
        fallback={phone(false)}
        holding={<PracticeSkeleton step={skeleton} />}
        onFail={reportDesktopFailure}
      >
        <DesktopPractice view={view} group={group} />
      </LazyBoundary>
    );
  }
  return (
    <>
      {phone(!failed)}
      {loading ? (
        <div className="hidden lg:block">
          <PracticeSkeleton step={skeleton} />
        </div>
      ) : null}
    </>
  );
}
