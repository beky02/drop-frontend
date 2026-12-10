"use client";

// Done (F110; the owner's "Final · Practice · done" and Desktop row 7's): "You've got it!" with the round's chips, See
// real drops and Practice again (no starter card: plan D5), and "In a real drop". The free round draws it in place when
// it ends (plan D3: no page change, so the round plays offline to its end); `/practice/done` is the same page opened
// bare (the title alone). Its words and pieces are shared with the desktop chunk.
import { useFormatEtb, useT } from "@drop/i18n";
import { CheckIcon, ClockIcon } from "@drop/ui";
import { Button } from "@drop/ui/kit";
import Link from "next/link";
import { useEffect, useRef, type MouseEvent, type ReactNode, type RefObject } from "react";
import { ShellLink } from "../../shell/shell-link";
import { PATH, type LessonTerms } from "./lesson-data";
import { StepBar } from "./lesson-parts";
import type { RoundResult } from "./practice-result";

/** What Done shows: the round (null when opened bare: the title alone) and the drop's terms for "In a real drop". */
export interface DoneModel {
  terms: LessonTerms;
  result: RoundResult | null;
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

/**
 * Practice again: a new round with its intro. In the round's own page, `onAgain` starts it there (no page change);
 * elsewhere the free round's page, replacing Done so Back from the next Done goes to the step before the rounds.
 */
export function AgainLink({
  onAgain,
  className,
  children,
}: {
  onAgain: (() => void) | undefined;
  className: string;
  children: ReactNode;
}) {
  const click = onAgain
    ? (event: MouseEvent<HTMLAnchorElement>) => {
        event.preventDefault();
        onAgain();
      }
    : undefined;
  return (
    <Link href={PATH.live} replace prefetch={false} onClick={click} className={className}>
      {children}
    </Link>
  );
}

function Done({
  model,
  heading,
  onAgain,
}: {
  model: DoneModel;
  heading: RefObject<HTMLHeadingElement | null>;
  onAgain: (() => void) | undefined;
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
        <AgainLink
          onAgain={onAgain}
          className="flex min-h-13 items-center justify-center rounded-v2-card bg-white text-body-l font-bold text-text shadow-[inset_0_0_0_1.5px_var(--c-line)] focus-ring"
        >
          {t("again")}
        </AgainLink>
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

/**
 * Done's phone page (row 13), its heading focused as it opens (a screen reader reads the round's end). `hidden`: hidden
 * from 1024 px, where the desktop page (or its skeleton) shows.
 */
export function PhoneDone({
  model,
  hidden,
  onAgain,
}: {
  model: DoneModel;
  hidden: boolean;
  onAgain?: (() => void) | undefined;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  return (
    <main
      className={`mx-auto flex min-h-dvh max-w-md flex-col bg-paper ${hidden ? "lg:hidden" : ""}`}
    >
      <StepBar step="done" />
      <Done model={model} heading={heading} onAgain={onAgain} />
    </main>
  );
}
