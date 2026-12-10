"use client";

// The lessons' pieces shared by the phone pages (tour-screen.tsx, done-parts.tsx) and the desktop chunk (F110): the
// lesson's model, the phone step bar, the scripted people's faces, the outcomes' tones, the clock note's words, the
// quiz's answer and its choices' looks. Each layout lays them out; the words and the state are the same in both.
import { useLocale, useT } from "@drop/i18n";
import { AlertIcon, CheckIcon } from "@drop/ui";
import { CloseIcon, avatarInitial } from "@drop/ui/kit";
import Link from "next/link";
import type { RefObject } from "react";
import { BackLink } from "../../lib/back";
import {
  BACK,
  FACE_COLOUR,
  FILLED,
  PATH,
  type LessonTerms,
  type ScriptedName,
  type TourStep,
} from "./lesson-data";
import { ArrowLeftIcon, CrownIcon } from "./practice-icons";
import type { QuizPick } from "./use-pick";

/** What a lesson shows, decided once above the layouts (the quiz's pick, the drop's terms). */
export interface LessonModel {
  step: "watch" | "quiz";
  terms: LessonTerms;
  pick: QuizPick;
}

/** The choices' group, which a wrong pick shakes (the page's ref, handed down on its own: usePick). */
export type PickGroup = RefObject<HTMLDivElement | null>;

/** The phone step bar: back, the three bars (decorative: the kicker says the step), Skip to the free round. */
export function StepBar({ step }: { step: TourStep }) {
  const t = useT("practice");
  const common = useT("common");
  return (
    <div className="flex h-14 items-center gap-s-3 pr-s-5 pl-s-1">
      <BackLink
        href={BACK[step]}
        aria-label={common("back")}
        className="flex min-h-tap-min min-w-tap-min flex-none items-center justify-center rounded-pill text-text focus-ring"
      >
        <ArrowLeftIcon className="size-5.5" />
      </BackLink>
      <div aria-hidden="true" className="flex flex-1 gap-1.5">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className={`h-[5px] flex-1 rounded-pill ${i < FILLED[step] ? "bg-indigo" : "bg-line"}`}
          />
        ))}
      </div>
      {/* Done keeps Skip's room, hidden (the board's `visibility: hidden`). */}
      {step !== "done" ? (
        <Link
          href={PATH.live}
          className="flex min-h-tap-min min-w-tap-min flex-none items-center justify-end text-body-s font-bold text-text-3 focus-ring"
        >
          {t("skip")}
        </Link>
      ) : (
        <span aria-hidden="true" className="invisible min-w-tap-min text-body-s font-bold">
          {t("skip")}
        </span>
      )}
    </div>
  );
}

/** A scripted person's face: their initial on their own colour, or the dash when nobody bids (sizes by class). */
export function Face({ name, className }: { name: ScriptedName | null; className: string }) {
  return (
    <span
      aria-hidden="true"
      className={`flex flex-none items-center justify-center rounded-pill font-bold ${
        name ? FACE_COLOUR[name] : "bg-line-strong text-text"
      } ${className}`}
    >
      {name ? avatarInitial(name) : "–"}
    </span>
  );
}

/** Each outcome's mark: its circle's colours and icon (the room's own tones). */
export const OUTCOME_TONES = {
  out: { circle: "bg-red-tint text-red-text", Icon: () => <CloseIcon className="size-3.5" /> },
  last: { circle: "bg-green-tint text-green-text", Icon: () => <CheckIcon className="size-3.5" /> },
  won: {
    circle: "bg-yellow-tint text-yellow-text",
    Icon: () => <CrownIcon className="size-3.5" />,
  },
} as const;

/** The watch step's note: a real drop's resets from `/config` (plan D1), else the line without numbers. */
export function useClockNote(terms: LessonTerms): string {
  const t = useT("practice");
  const locale = useLocale();
  if (!terms.steps) return t("clockNoteAny");
  const { first, rest, last } = terms.steps;
  // The board's own separators: "0:45, 0:30, 0:20" and "0:45፣ 0:30፣ 0:20".
  return t("clockNote", { first, rest: rest.join(locale === "am" ? "፣ " : ", "), last });
}

/** A choice's look: the right pick green, a wrong pick amber, the others white (both layouts' boards). */
export function choiceLook(picked: boolean, right: boolean): string {
  if (picked && right) return "bg-mint-soft shadow-[inset_0_0_0_2px_var(--c-green-text)]";
  if (picked) return "bg-amber-tint shadow-[inset_0_0_0_2px_var(--c-amber-text)]";
  return "bg-white inset-shadow-ring-1";
}

/** The quiz's answer, read out as it appears: always mounted, empty until a pick. */
export function Answer({ pick, className }: { pick: QuizPick; className: string }) {
  const t = useT("practice");
  return (
    <p
      role="status"
      className={`flex items-start gap-s-3 empty:hidden ${pick.right ? "bg-green-tint text-green-text" : "bg-amber-tint text-amber-text"} ${className}`}
    >
      {pick.right ? (
        <>
          <CheckIcon aria-hidden="true" className="mt-0.5 size-4 flex-none" />
          <span>{t("qRight")}</span>
        </>
      ) : pick.picked ? (
        <>
          <AlertIcon aria-hidden="true" className="mt-0.5 size-4 flex-none" />
          <span>{t("quizWrong")}</span>
        </>
      ) : null}
    </p>
  );
}
