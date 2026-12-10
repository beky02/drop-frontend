"use client";

// The practice steps around the free round (F110; the owner's row 13 on the phone, Desktop row 7 from 1024 px): watch a
// scripted round (step 1), say who wins (step 2), then the free round (`/practice/live`, step 3); Done is that round's
// result ("You've got it!", the round's chips, "In a real drop", Practice again), its figures in the URL. Nothing is
// charged and nothing is sent (rule 6); the only amount is Done's "ETB 0". The step bar: back, three bars, Skip (→ the
// free round). From 1024 px the desktop layout is its own lazy chunk (desktop/), the phone page in its place if it can't
// load; the exported HTML carries the desktop skeleton too, shown by CSS from 1024 px (F98's first paint).
import type { ApiClient } from "@drop/api";
import { useFormatEtb, useLocale, useT } from "@drop/i18n";
import { AlertIcon, CheckIcon, ClockIcon } from "@drop/ui";
import { Button, CloseIcon, avatarColour, avatarInitial, type KitLinkProps } from "@drop/ui/kit";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, type ReactNode, type RefObject } from "react";
import { LazyBoundary } from "../../components/lazy-boundary";
import { api as appApi } from "../../lib/api";
import { BackLink } from "../../lib/back";
import { reportDesktopFailure, useDesktopFailed } from "../../shell/desktop-pages";
import { ShellLink } from "../../shell/shell-link";
import { useDesktopLayout, useDesktopLoading } from "../../shell/use-desktop";
import { LazyDesktopPractice } from "./desktop/desktop-practice-lazy";
import { PracticeSkeleton } from "./desktop/practice-skeleton";
import {
  BACK,
  BEATS,
  FACE_COLOUR,
  FILLED,
  OUTCOMES,
  PATH,
  PEOPLE,
  WATCH_WINNER,
  useLessonTerms,
  type Beat,
  type LessonTerms,
  type TourStep,
} from "./lesson-data";
import { ArrowLeftIcon, CrownIcon, PeopleIcon } from "./practice-icons";
import { parseResult, type RoundResult } from "./practice-result";
import { usePick, type Pick } from "./use-pick";

export type { TourStep } from "./lesson-data";

function AppLink({ href, ...props }: KitLinkProps) {
  return <Link href={href} {...props} />;
}

/** What a step shows, decided once above the layouts (the quiz's pick, the drop's terms, Done's round). */
export interface TourModel {
  step: TourStep;
  terms: LessonTerms;
  pick: Pick;
  /** Done's round, from its URL; null when Done was opened bare (the title alone). */
  result: RoundResult | null;
}

/** The step bar: back, the three bars (decorative: the kicker says the step), Skip to the free round. */
function StepBar({ step }: { step: TourStep }) {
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
export function Face({ name, className }: { name: string | null; className: string }) {
  return (
    <span
      aria-hidden="true"
      className={`flex flex-none items-center justify-center rounded-pill font-bold ${
        name ? (FACE_COLOUR[name] ?? avatarColour(name)) : "bg-line-strong text-text"
      } ${className}`}
    >
      {name ? avatarInitial(name) : "–"}
    </span>
  );
}

/** One beat: the clock when it happened (0:00 in the red capsule), who, what, where the clock went. */
function BeatRow({
  time,
  who,
  to,
  children,
}: {
  time: string;
  who: string | null;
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

/** Each outcome's mark: its circle's colours and icon (the room's own tones). Shared with the desktop chunk. */
export const OUTCOME_TONES = {
  out: { circle: "bg-red-tint text-red-text", Icon: () => <CloseIcon className="size-3.5" /> },
  last: { circle: "bg-green-tint text-green-text", Icon: () => <CheckIcon className="size-3.5" /> },
  won: {
    circle: "bg-yellow-tint text-yellow-text",
    Icon: () => <CrownIcon className="size-3.5" />,
  },
} as const;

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

/** The watch step's note: a real drop's resets from `/config` (plan D1), else the line without numbers. */
export function useClockNote(terms: LessonTerms): string {
  const t = useT("practice");
  const locale = useLocale();
  if (!terms.steps) return t("clockNoteAny");
  const { first, rest, last } = terms.steps;
  // The board's own separators: "0:45, 0:30, 0:20" and "0:45፣ 0:30፣ 0:20".
  return t("clockNote", { first, rest: rest.join(locale === "am" ? "፣ " : ", "), last });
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

/** The choices' group, which a wrong pick shakes (Tour's ref, handed down on its own: usePick). */
export type PickGroup = RefObject<HTMLDivElement | null>;

/** The quiz's three people: buttons, pressed when picked; a wrong pick shakes them (usePick). */
function Choices({ pick, group }: { pick: Pick; group: PickGroup }) {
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
            className={`flex h-[104px] flex-col items-center justify-center gap-s-2 rounded-[18px] focus-ring ${
              picked && pick.right
                ? "bg-mint-soft shadow-[inset_0_0_0_2px_var(--c-green-text)]"
                : picked
                  ? "bg-amber-tint shadow-[inset_0_0_0_2px_var(--c-amber-text)]"
                  : "bg-white inset-shadow-ring-1"
            }`}
          >
            <Face name={name} className="size-10 text-v2-body" />
            <span className="text-v2-body font-bold">{name}</span>
          </button>
        );
      })}
    </div>
  );
}

/** The quiz's answer, read out as it appears: always mounted, empty until a pick. */
export function Answer({ pick, className }: { pick: Pick; className: string }) {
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

/** Steps 1 and 2: the kicker, the title (focused when the step opens), the round, then the step's own parts. */
function Lesson({
  model,
  heading,
  group,
}: {
  model: TourModel & { step: "watch" | "quiz" };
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

/** Done's chips: your bids, ETB 0, and the round's time (seconds under a minute, else whole minutes). */
export function useDoneChips(result: RoundResult): string[] {
  const t = useT("practice");
  const etb = useFormatEtb();
  return [
    t("dBids", { count: result.bids }),
    etb(0),
    result.seconds < 60
      ? t("dSeconds", { count: result.seconds })
      : t("dMinutes", { count: Math.round(result.seconds / 60) }),
  ];
}

/** Done's heading: "You've got it!" and the win's line; a bot's win keeps F35's lines (plan D4). */
export function useDoneHeading(result: RoundResult | null): { title: string; line: string | null } {
  const t = useT("practice");
  if (result && !result.won) return { title: t("lostTitle"), line: t("lostBody") };
  return { title: t("dTitle"), line: result ? t("dResult", { n: result.bids }) : null };
}

/** "In a real drop": How it works' facts, the clock's from `/config` (plan D1, D11). */
export function useRealFacts(terms: LessonTerms): string[] {
  const t = useT("practice");
  return [
    t("real1"),
    t("real2"),
    t("real3"),
    terms.first ? t("real4", { first: terms.first }) : t("real4Any"),
  ];
}

function Done({
  model,
  heading,
}: {
  model: TourModel;
  heading: RefObject<HTMLHeadingElement | null>;
}) {
  const t = useT("practice");
  const { result, terms } = model;
  const { title, line } = useDoneHeading(result);
  const lost = result !== null && !result.won;
  return (
    <div className="flex flex-col gap-3.5 px-page-x pt-1.5 pb-s-8">
      <div className="flex items-center gap-3.5">
        <span
          className={`flex size-14 flex-none items-center justify-center rounded-pill ${lost ? "bg-white text-text-2 inset-shadow-ring-1" : "bg-indigo text-mint"}`}
        >
          {lost ? (
            <ClockIcon aria-hidden="true" className="size-7" />
          ) : (
            <CheckIcon aria-hidden="true" className="size-7" />
          )}
        </span>
        <div className="min-w-0">
          <h1 ref={heading} tabIndex={-1} className="text-h1 font-extrabold focus:outline-none">
            {title}
          </h1>
          {line ? <p className="text-body-s text-text-2">{line}</p> : null}
        </div>
      </div>
      {result ? <DoneChips result={result} /> : null}
      <div className="flex flex-col gap-2.5">
        <Button href="/drops/" Link={ShellLink}>
          {t("seeDrops")}
        </Button>
        <ShellLink
          href={PATH.live}
          className="flex min-h-13 items-center justify-center rounded-v2-card bg-white text-body-l font-bold text-text shadow-[inset_0_0_0_1.5px_var(--c-line)] focus-ring"
        >
          {t("again")}
        </ShellLink>
      </div>
      <RealDrop terms={terms} />
    </div>
  );
}

function DoneChips({ result }: { result: RoundResult }) {
  const chips = useDoneChips(result);
  return (
    <ul role="list" className="flex flex-wrap gap-s-2">
      {chips.map((chip) => (
        <li
          key={chip}
          className="inline-flex h-[30px] items-center rounded-pill bg-white px-2.5 text-micro font-extrabold whitespace-nowrap text-text-2 tabular-nums inset-shadow-ring-1"
        >
          {chip}
        </li>
      ))}
    </ul>
  );
}

function RealDrop({ terms }: { terms: LessonTerms }) {
  const t = useT("practice");
  const facts = useRealFacts(terms);
  return (
    <section aria-labelledby="practice-real" className="rounded-[22px] bg-white p-s-6 shadow-card">
      <h2 id="practice-real" className="text-v2-body font-bold text-text">
        {t("dReal")}
      </h2>
      <ul role="list" className="flex flex-col">
        {facts.map((fact) => (
          <li key={fact} className="mt-2.5 flex gap-2.5 text-body-s text-text-2">
            <span aria-hidden="true" className="mt-2 size-1.5 flex-none rounded-pill bg-indigo" />
            {fact}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The phone page (row 13). `hidden`: hidden from 1024 px, where the desktop page (or its skeleton) shows. */
function PhoneTour({
  model,
  group,
  hidden,
}: {
  model: TourModel;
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
      {model.step === "done" ? (
        <Done model={model} heading={heading} />
      ) : (
        <Lesson
          model={model as TourModel & { step: "watch" | "quiz" }}
          heading={heading}
          group={group}
        />
      )}
    </main>
  );
}

/**
 * A step at its width. From 1024 px the desktop page (its skeleton while the chunk loads); below, and before the width is
 * known, the phone page, hidden from 1024 px with the skeleton beside it (the exported HTML is desktop-shaped from the
 * first paint). After a desktop chunk failed, the phone page at every width.
 */
function Tour({
  step,
  api,
  result,
}: {
  step: TourStep;
  api: ApiClient;
  result: RoundResult | null;
}) {
  const terms = useLessonTerms(api);
  const group = useRef<HTMLDivElement>(null);
  const pick = usePick(group);
  const model: TourModel = { step, terms, pick, result };
  const desktop = useDesktopLayout();
  const failed = useDesktopFailed();
  const loading = useDesktopLoading();
  if (desktop) {
    return (
      <LazyBoundary
        fallback={<PhoneTour model={model} group={group} hidden={false} />}
        holding={<PracticeSkeleton step={step} />}
        onFail={reportDesktopFailure}
      >
        <LazyDesktopPractice view={{ kind: "tour", model }} group={group} />
      </LazyBoundary>
    );
  }
  return (
    <>
      <PhoneTour model={model} group={group} hidden={!failed} />
      {loading ? (
        <div className="hidden lg:block">
          <PracticeSkeleton step={step} />
        </div>
      ) : null}
    </>
  );
}

/** Done reads its round from the URL, inside `<Suspense>` (the exported HTML shows Done opened bare). */
function DoneFromUrl({ api }: { api: ApiClient }) {
  const result = parseResult(useSearchParams());
  return <Tour step="done" api={api} result={result} />;
}

export function PracticeTour({ step, api = appApi }: { step: TourStep; api?: ApiClient }) {
  if (step !== "done") return <Tour step={step} api={api} result={null} />;
  return (
    <Suspense fallback={<Tour step="done" api={api} result={null} />}>
      <DoneFromUrl api={api} />
    </Suspense>
  );
}
