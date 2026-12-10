"use client";

// The practice steps around the free round (F110; the owner's row 13 on the phone, Desktop row 7 from 1024 px): watch a
// scripted round (step 1), say who wins (step 2), then the free round (`/practice/live`, step 3), which draws Done in
// place when it ends (done-parts.tsx); `/practice/done` is Done opened bare. Nothing is charged and nothing is sent
// (rule 6). The step bar: back, three bars, Skip (→ the free round). From 1024 px the desktop layout is its own lazy
// chunk (desktop/), the phone page in its place if it can't load; the exported HTML carries the desktop skeleton too,
// shown by CSS from 1024 px (F98's first paint).
import type { ApiClient } from "@drop/api";
import { useT } from "@drop/i18n";
import { ClockIcon } from "@drop/ui";
import { Button, type KitLinkProps } from "@drop/ui/kit";
import Link from "next/link";
import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import { api as appApi } from "../../lib/api";
import { PracticeLayout } from "./desktop/desktop-practice-lazy";
import { PhoneDone } from "./done-parts";
import {
  BEATS,
  FILLED,
  OUTCOMES,
  PATH,
  PEOPLE,
  WATCH_WINNER,
  useLessonTerms,
  type Beat,
  type LessonTerms,
  type ScriptedName,
  type TourStep,
} from "./lesson-data";
import {
  Answer,
  Face,
  OUTCOME_TONES,
  StepBar,
  choiceLook,
  useClockNote,
  type LessonModel,
  type PickGroup,
} from "./lesson-parts";
import { PeopleIcon } from "./practice-icons";
import { usePick, type QuizPick } from "./use-pick";

export type { TourStep } from "./lesson-data";

function AppLink({ href, ...props }: KitLinkProps) {
  return <Link href={href} {...props} />;
}

/** One beat: the clock when it happened (0:00 in the red capsule), who, what, where the clock went. */
function BeatRow({
  time,
  who,
  to,
  children,
}: {
  time: string;
  who: ScriptedName | null;
  to?: string;
  children: ReactNode;
}) {
  return (
    <li className="flex items-center gap-s-3 border-t border-line-soft py-2.5">
      <span
        className={`flex h-8 min-w-13 flex-none items-center justify-center rounded-pill px-s-2 text-body-s font-extrabold tabular-nums ${
          time === "0:00" ? "bg-red text-white" : "bg-white inset-shadow-ring-1"
        }`}
      >
        {time}
      </span>
      <Face name={who} className="size-7 text-caption" />
      <span className="min-w-0 flex-1 text-v2-body font-semibold">{children}</span>
      {to ? (
        <span className="flex-none text-caption text-text-3">
          <span aria-hidden="true">→ </span>
          {to}
        </span>
      ) : null}
    </li>
  );
}

/** A scripted round: "3 people bid · …", its three beats, then 0:00. */
function RoundCard({ step, terms }: { step: "watch" | "quiz"; terms: LessonTerms }) {
  const t = useT("practice");
  const watch = step === "watch";
  return (
    <div className="rounded-[22px] bg-white px-3.5 py-1.5 shadow-card">
      <p className="flex items-center gap-s-2 py-2.5 text-caption text-text-3">
        <PeopleIcon className="size-4" />
        {watch ? t("wHead", { reset: terms.reset }) : t("qHead")}
      </p>
      <ol role="list">
        {BEATS[step].map((beat: Beat) => (
          <BeatRow key={beat.line} time={beat.time} who={beat.who} to={terms.reset}>
            {t(beat.line)}
          </BeatRow>
        ))}
        <BeatRow time="0:00" who={watch ? WATCH_WINNER : null}>
          {watch ? t("w4", { seconds: terms.seconds }) : t("q4")}
        </BeatRow>
      </ol>
    </div>
  );
}

/** The watch step's three lines, each in the room's own tone. */
function Outcomes() {
  const t = useT("practice");
  return (
    <ul role="list" className="rounded-[22px] bg-white px-3.5 py-1.5 shadow-card">
      {OUTCOMES.map(({ line, tone }, i) => {
        const { circle, Icon } = OUTCOME_TONES[tone];
        return (
          <li
            key={line}
            className={`flex items-center gap-s-3 py-2.5 text-body-s ${i > 0 ? "border-t border-line-soft" : ""} ${
              tone === "won" ? "font-extrabold text-text" : "text-text-2"
            }`}
          >
            <span
              className={`flex size-6.5 flex-none items-center justify-center rounded-pill ${circle}`}
            >
              <Icon />
            </span>
            {t(line)}
          </li>
        );
      })}
    </ul>
  );
}

function ClockNote({ terms }: { terms: LessonTerms }) {
  const note = useClockNote(terms);
  return (
    <p className="flex gap-s-3 rounded-v2-card bg-indigo-tint px-3.5 py-3 text-caption text-indigo">
      <ClockIcon aria-hidden="true" className="mt-px size-4 flex-none" />
      <span>{note}</span>
    </p>
  );
}

/** The quiz's three people: buttons, pressed when picked; a wrong pick shakes them (usePick). */
function Choices({ pick, group }: { pick: QuizPick; group: PickGroup }) {
  const t = useT("practice");
  return (
    <div ref={group} role="group" aria-label={t("qSub")} className="grid grid-cols-3 gap-s-2">
      {PEOPLE.map((name) => {
        const picked = pick.picked === name;
        return (
          <button
            key={name}
            type="button"
            aria-pressed={picked}
            onClick={() => pick.choose(name)}
            className={`flex h-[104px] flex-col items-center justify-center gap-s-2 rounded-[18px] focus-ring ${choiceLook(picked, pick.right)}`}
          >
            <Face name={name} className="size-10 text-v2-body" />
            <span className="text-v2-body font-bold">{name}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Steps 1 and 2: the kicker, the title (focused when the step opens), the round, then the step's own parts. */
function Lesson({
  model,
  heading,
  group,
}: {
  model: LessonModel;
  heading: RefObject<HTMLHeadingElement | null>;
  group: PickGroup;
}) {
  const t = useT("practice");
  const { step, terms, pick } = model;
  const watch = step === "watch";
  return (
    <div className="flex flex-col gap-3.5 px-page-x pt-1.5 pb-s-8">
      <div>
        <p className="text-micro font-extrabold tracking-[0.6px] text-link uppercase">
          {t("label", { step: FILLED[step] })}
        </p>
        <h1
          ref={heading}
          tabIndex={-1}
          className="mt-1.5 text-h1 font-extrabold tracking-[-0.4px] focus:outline-none"
        >
          {watch ? t("wTitle") : t("qTitle")}
        </h1>
        <p className="mt-s-1 text-v2-body text-text-3">{watch ? t("wSub") : t("qSub")}</p>
      </div>
      <RoundCard step={step} terms={terms} />
      {watch ? (
        <>
          <Outcomes />
          <ClockNote terms={terms} />
        </>
      ) : (
        <>
          <Choices pick={pick} group={group} />
          <Answer pick={pick} className="rounded-v2-card px-3.5 py-3 text-body-s font-semibold" />
        </>
      )}
      <Button href={watch ? PATH.quiz : PATH.live} Link={AppLink} className="mt-s-1">
        {watch ? t("wNext") : t("qNext")}
      </Button>
    </div>
  );
}

/** A lesson's phone page (row 13): the step bar, then the lesson, its heading focused as it opens. */
function PhoneLesson({
  model,
  group,
  hidden,
}: {
  model: LessonModel;
  group: PickGroup;
  hidden: boolean;
}) {
  // Each step replaces the last: focus its heading so a screen reader reads it.
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, [model.step]);
  return (
    <main
      className={`mx-auto flex min-h-dvh max-w-md flex-col bg-paper ${hidden ? "lg:hidden" : ""}`}
    >
      <StepBar step={model.step} />
      <Lesson model={model} heading={heading} group={group} />
    </main>
  );
}

/** A lesson at its width (PracticeLayout), its pick held here so a resize across 1024 px keeps it. */
function LessonPage({ step, api }: { step: "watch" | "quiz"; api: ApiClient }) {
  const terms = useLessonTerms(api);
  const group = useRef<HTMLDivElement>(null);
  const pick = usePick(group);
  const model: LessonModel = { step, terms, pick };
  return (
    <PracticeLayout
      view={{ kind: "lesson", model }}
      group={group}
      skeleton={step}
      phone={(hidden) => <PhoneLesson model={model} group={group} hidden={hidden} />}
    />
  );
}

/** `/practice/done`: Done opened bare (the title alone, no chips), at its width. */
function DonePage({ api }: { api: ApiClient }) {
  const model = { terms: useLessonTerms(api), result: null };
  return (
    <PracticeLayout
      view={{ kind: "done", model }}
      skeleton="done"
      phone={(hidden) => <PhoneDone model={model} hidden={hidden} />}
    />
  );
}

export function PracticeTour({ step, api = appApi }: { step: TourStep; api?: ApiClient }) {
  return step === "done" ? <DonePage api={api} /> : <LessonPage step={step} api={api} />;
}
