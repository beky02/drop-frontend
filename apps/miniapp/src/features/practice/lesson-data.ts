"use client";

// The practice steps' shared facts (F110; the owner's row 13 and Desktop row 7): the order of the steps, their pages,
// the two scripted rounds, the quiz's people, and the words a step reads from the drop's terms. Both layouts (the
// phone page and the desktop chunk) draw from here, so they always say the same.
import type { ApiClient, AppConfig } from "@drop/api";
import { formatCountdown, resetSeconds } from "@drop/core-ts";
import { AVATAR_PALETTE } from "@drop/ui/kit";
import { useDefaultDrop } from "../../config/use-default-drop";
import { clockSteps, firstReset } from "./clock-steps";
import { roundTerms, startOf } from "./practice-terms";

export type TourStep = "watch" | "quiz" | "done";

/** The four pages, in the boards' order: watch (1), who wins? (2), the free round (3), then Done. */
export const PATH = {
  watch: "/practice/",
  quiz: "/practice/quiz/",
  live: "/practice/live/",
  done: "/practice/done/",
} as const satisfies Record<string, `/${string}`>;

/** Back's fallback when a step was opened first (else back where the user came from). */
export const BACK: Record<TourStep, `/${string}`> = {
  watch: "/",
  quiz: PATH.watch,
  done: "/",
};

/** The step bar: how many of its three bars are filled (Done fills all three, as the free round's step). */
export const FILLED: Record<TourStep, number> = { watch: 1, quiz: 2, done: 3 };

/** The scripted rounds' six people (each with their own colour: FACE_COLOUR). */
export type ScriptedName = "Abebe" | "Sara" | "Dawit" | "Hana" | "Yonas" | "Meron";

/** One beat of a scripted round: the clock when it happened, who, and the line's key. */
export interface Beat {
  time: string;
  who: ScriptedName;
  line: "w1" | "w2" | "w3" | "q1" | "q2" | "q3";
}

/** The board's beats (F110: 0:06/0:04/0:03 and 0:08/0:05/0:02), each putting the clock back to the round's reset. */
export const BEATS: Record<"watch" | "quiz", readonly Beat[]> = {
  watch: [
    { time: "0:06", who: "Abebe", line: "w1" },
    { time: "0:04", who: "Sara", line: "w2" },
    { time: "0:03", who: "Dawit", line: "w3" },
  ],
  quiz: [
    { time: "0:08", who: "Hana", line: "q1" },
    { time: "0:05", who: "Yonas", line: "q2" },
    { time: "0:02", who: "Meron", line: "q3" },
  ],
};

/**
 * The scripted people's colours, from the avatar palette: the boards' (blue, mint, purple; blue, mint, orange), so the
 * three in a round never share one (a nickname's hash can: the quiz's three all hashed to mint).
 */
export const FACE_COLOUR = {
  Abebe: AVATAR_PALETTE[1],
  Sara: AVATAR_PALETTE[2],
  Dawit: AVATAR_PALETTE[3],
  Hana: AVATAR_PALETTE[1],
  Yonas: AVATAR_PALETTE[2],
  Meron: AVATAR_PALETTE[0],
} as const satisfies Record<ScriptedName, (typeof AVATAR_PALETTE)[number]>;

/** The watch step's winner, shown on its 0:00 line. */
export const WATCH_WINNER: ScriptedName = "Dawit";

/** The quiz: three people, the last of them won. */
export const PEOPLE = ["Hana", "Yonas", "Meron"] as const satisfies readonly ScriptedName[];
export const WINNER: (typeof PEOPLE)[number] = "Meron";

/** The watch step's three lines, in the room's own tones: outbid red, the last bid green, the win amber and bold. */
export const OUTCOMES = [
  { line: "e1", tone: "out" },
  { line: "e2", tone: "last" },
  { line: "e3", tone: "won" },
] as const;

export interface LessonTerms {
  /** What a bid puts the scripted clocks back to: the free round's own reset ("0:30"), so the sample agrees with it. */
  reset: string;
  /** The same in whole seconds ("Nobody bids for 30 seconds"). */
  seconds: number;
  /** The watch step's note: the default drop's own resets (plan D1), or null for the line without numbers. */
  steps: ReturnType<typeof clockSteps>;
  /** Done's fourth fact: the default drop's first reset, or null for the line without it. */
  first: string | null;
}

/**
 * The words the steps read from the drop's terms (F110 plan D1, D2): the default drop for what a real drop does, and
 * the free round's own reset for the samples: the phase the round starts in, from the same terms the round is made with
 * (`roundTerms`, else the contract's default drop), through core-ts.
 */
export function lessonTermsOf(drop: AppConfig["defaultDrop"] | null | undefined): LessonTerms {
  const { phases } = roundTerms(drop);
  const seconds = resetSeconds(startOf(phases) * 1000, phases);
  return {
    reset: formatCountdown(seconds * 1000),
    seconds,
    steps: clockSteps(drop?.phases),
    first: firstReset(drop?.phases),
  };
}

/** The steps' terms from `/config`'s default drop (the query the app already holds; How it works' and Home's). */
export function useLessonTerms(api?: ApiClient): LessonTerms {
  return lessonTermsOf(useDefaultDrop(api).data);
}
