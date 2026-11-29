"use client";

// B3 Practice in three steps (the boards V2Practice, V2PracticeQuiz, V2PracticeDone; F35): watch a scripted round, say
// who wins, then go to the practice round on the live screen. Nothing is charged; the only amounts are Done's "In a
// real drop" rows, How it works' approved lines with `/config`'s default drop (none without an answer). The top bar:
// back, the three progress bars, Skip (→ the last step).
import type { ApiClient } from "@drop/api";
import { cumulativeSpend } from "@drop/core-ts";
import { useFormatEtb, useT } from "@drop/i18n";
import { AlertIcon, CheckIcon, ChevronLeftIcon, useReducedMotion } from "@drop/ui";
import { Avatar, Button, CloseIcon, UserIcon, type KitLinkProps } from "@drop/ui/kit";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { api as appApi } from "../../lib/api";
import { useDefaultDrop } from "../../config/use-default-drop";
import { BackLink } from "../../lib/back";

export type TourStep = "watch" | "quiz" | "done";
const STEPS: readonly TourStep[] = ["watch", "quiz", "done"];
const PATH: Record<TourStep, `/${string}`> = {
  watch: "/practice/",
  quiz: "/practice/quiz/",
  done: "/practice/done/",
};

function AppLink({ href, ...props }: KitLinkProps) {
  return <Link href={href} {...props} />;
}

/** One beat of a scripted round: the clock when it happened, who, what, where the clock went. */
function Beat({
  time,
  who,
  children,
  to,
}: {
  time: string;
  who: string | null;
  children: ReactNode;
  to?: string;
}) {
  return (
    <li className="flex min-h-12 items-center gap-s-4 border-t border-line-soft">
      {/* The clock running out is the board's red capsule. */}
      <span
        className={`flex h-[30px] w-13 flex-none items-center justify-center rounded-pill text-body-s font-extrabold tabular-nums ${
          time === "0:00" ? "bg-red text-white" : "bg-paper inset-shadow-ring-1"
        }`}
      >
        {time}
      </span>
      {who ? (
        <Avatar nickname={who} size="sm" />
      ) : (
        <span aria-hidden="true" className="w-7 text-center">
          –
        </span>
      )}
      <span className="min-w-0 flex-1 text-body-s font-semibold">{children}</span>
      {to ? <span className="flex-none text-micro font-semibold text-text-3">→ {to}</span> : null}
    </li>
  );
}

function RoundCard({
  head,
  children,
  footer,
}: {
  head: string;
  children: ReactNode;
  /** What the round showed, under a divider inside the card (the watch step's three lines). */
  footer?: ReactNode;
}) {
  return (
    <div className="mt-s-6 rounded-lg bg-white px-s-6 pt-s-1 pb-s-6 inset-shadow-ring-1">
      <p className="flex h-9 items-center gap-s-2 text-micro font-semibold text-text-3">
        <UserIcon className="size-4" />
        {head}
      </p>
      <ol role="list">{children}</ol>
      {footer ? <div className="mt-s-3 border-t border-line-soft pt-s-4">{footer}</div> : null}
    </div>
  );
}

/** The board's crown for the winner's line (no kit icon): 2 px line, round caps, 24 grid. */
function CrownIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className="size-3.5"
    >
      <path d="M3 8l4 4 5-7 5 7 4-4-2 11H5z" />
    </svg>
  );
}

/** The watch step's lines, each in the room's own tone: outbid red, the last bid green, the win amber and bold. */
const EXPLAINED = [
  {
    line: "e1",
    tone: "bg-red-tint text-red-text",
    Icon: () => <CloseIcon className="size-3.5" />,
    bold: false,
  },
  {
    line: "e2",
    tone: "bg-green-tint text-green-text",
    Icon: () => <CheckIcon className="size-3.5" />,
    bold: false,
  },
  { line: "e3", tone: "bg-yellow-tint text-yellow-text", Icon: CrownIcon, bold: true },
] as const;

function Watch() {
  const t = useT("practice");
  return (
    <>
      <RoundCard
        head={t("wHead")}
        footer={
          <ul role="list" className="flex flex-col gap-s-3">
            {EXPLAINED.map(({ line, tone, Icon, bold }) => (
              <li
                key={line}
                className={`flex items-start gap-s-3 text-body-s text-text ${bold ? "font-bold" : ""}`}
              >
                <span
                  className={`flex size-6.5 flex-none items-center justify-center rounded-pill ${tone}`}
                >
                  <Icon />
                </span>
                {t(line)}
              </li>
            ))}
          </ul>
        }
      >
        <Beat time="0:18" who="Abebe" to="0:30">
          {t("w1")}
        </Beat>
        <Beat time="0:09" who="Sara" to="0:30">
          {t("w2")}
        </Beat>
        <Beat time="0:04" who="Dawit" to="0:30">
          {t("w3")}
        </Beat>
        <Beat time="0:00" who="Dawit">
          {t("w4")}
        </Beat>
      </RoundCard>
      <Button href={PATH.quiz} Link={AppLink} className="mt-s-8">
        {t("wNext")}
      </Button>
    </>
  );
}

const PEOPLE = ["Hana", "Yonas", "Meron"] as const;
const WINNER = "Meron";

function Quiz() {
  const t = useT("practice");
  const reduced = useReducedMotion();
  const [picked, setPicked] = useState<string | null>(null);
  const options = useRef<HTMLDivElement>(null);
  const right = picked === WINNER;
  /** A wrong tap shakes the answers, only without reduced motion (design-spec §3), where the WebView can animate. */
  const shake = () => {
    if (reduced) return;
    options.current?.animate?.(
      [
        { transform: "translateX(0)" },
        { transform: "translateX(-6px)" },
        { transform: "translateX(6px)" },
        { transform: "translateX(0)" },
      ],
      { duration: 300, easing: "ease-in-out" },
    );
  };
  return (
    <>
      <RoundCard head={t("qHead")}>
        <Beat time="0:21" who="Hana" to="0:30">
          {t("q1")}
        </Beat>
        <Beat time="0:11" who="Yonas" to="0:30">
          {t("q2")}
        </Beat>
        <Beat time="0:02" who="Meron" to="0:30">
          {t("q3")}
        </Beat>
        <Beat time="0:00" who={null}>
          {t("q4")}
        </Beat>
      </RoundCard>
      <div
        ref={options}
        role="group"
        aria-label={t("qSub")}
        className="mt-s-6 grid grid-cols-3 gap-s-3"
      >
        {PEOPLE.map((name) => {
          const on = picked === name && right;
          const wrong = picked === name && !right;
          return (
            <button
              key={name}
              type="button"
              aria-pressed={picked === name}
              onClick={() => {
                setPicked(name);
                if (name !== WINNER) shake();
              }}
              className={`flex h-[92px] flex-col items-center justify-center gap-s-2 rounded-v2-card focus-ring ${
                on
                  ? "bg-green-tint shadow-[inset_0_0_0_2px_var(--c-green-text)]"
                  : wrong
                    ? "bg-amber-tint shadow-[inset_0_0_0_2px_var(--c-amber-text)]"
                    : "bg-white inset-shadow-ring-1"
              }`}
            >
              <Avatar nickname={name} size="lg" />
              <span className="text-body-s font-bold">{name}</span>
            </button>
          );
        })}
      </div>
      {/* Always mounted: the answer is read out as it appears. */}
      <p
        role="status"
        className={`mt-s-5 flex items-start gap-s-3 rounded-v2-card px-s-5 py-s-4 text-body-s font-bold empty:hidden ${
          right ? "bg-green-tint text-green-text" : "bg-amber-tint text-amber-text"
        }`}
      >
        {right ? (
          <>
            <CheckIcon aria-hidden="true" className="mt-px size-4.5 flex-none" />
            <span>{t("qRight")}</span>
          </>
        ) : picked ? (
          <>
            <AlertIcon aria-hidden="true" className="mt-px size-4.5 flex-none" />
            <span>{t("quizWrong")}</span>
          </>
        ) : null}
      </p>
      <Button href={PATH.done} Link={AppLink} className="mt-s-8">
        {t("qNext")}
      </Button>
    </>
  );
}

function Done({ api, heading }: { api: ApiClient; heading: RefObject<HTMLHeadingElement | null> }) {
  const t = useT("practice");
  return (
    <>
      <div className="flex items-center gap-s-5 pt-s-6">
        <span className="flex size-12 flex-none items-center justify-center rounded-pill bg-text text-mint">
          <CheckIcon className="size-6" />
        </span>
        <h1 ref={heading} tabIndex={-1} className="text-h1 focus:outline-none">
          {t("dTitle")}
        </h1>
      </div>
      <div className="mt-s-8 rounded-lg border-[1.5px] border-text bg-white p-s-7">
        <div className="flex items-start gap-s-5">
          <div className="min-w-0 flex-1">
            <span className="inline-flex h-6 items-center rounded-pill bg-indigo-tint px-s-3 text-micro font-bold text-indigo-2">
              {t("dTag")}
            </span>
            <p className="mt-s-3 text-v2-title">{t("dCard")}</p>
            <p className="mt-s-1 text-body-s text-text-3">{t("dCardSub")}</p>
          </div>
          <span
            aria-hidden="true"
            className="flex h-12 flex-none items-center rounded-pill bg-paper px-s-5 text-h3 font-extrabold tabular-nums inset-shadow-ring-1"
          >
            0:30
          </span>
        </div>
        <div className="mt-s-5 flex gap-s-3">
          <span className="inline-flex h-7 items-center gap-s-1 rounded-pill bg-paper px-s-4 text-micro font-bold text-text-2">
            <CheckIcon />
            {t("dChip1")}
          </span>
          <span className="inline-flex h-7 items-center gap-s-1 rounded-pill bg-paper px-s-4 text-micro font-bold text-text-2">
            <CheckIcon />
            {t("dChip2")}
          </span>
        </div>
        <Button href="/practice/live/" Link={AppLink} className="mt-s-6">
          {t("dGo")}
        </Button>
      </div>
      <InARealDrop api={api} />
    </>
  );
}

/** Done's "In a real drop": How it works' cost rows with `/config`'s default drop; nothing without an answer. */
function InARealDrop({ api }: { api: ApiClient }) {
  const t = useT("practice");
  const how = useT("howItWorks");
  const etb = useFormatEtb();
  const { data: drop } = useDefaultDrop(api);
  if (!drop || drop.ladderSantim.length === 0) return null;
  const { entryFeeSantim, ladderSantim, maxSpendSantim } = drop;
  const bidsSantim =
    cumulativeSpend({ bidsUsed: ladderSantim.length, entryFeeSantim, ladderSantim }) -
    entryFeeSantim;
  return (
    <section
      aria-labelledby="practice-real"
      className="mt-s-6 rounded-v2-card bg-white px-s-6 py-s-5 inset-shadow-ring-1"
    >
      <h2 id="practice-real" className="text-micro font-bold tracking-wide text-text-3 uppercase">
        {t("dReal")}
      </h2>
      <dl className="mt-s-3 flex flex-col gap-s-2 text-body-s tabular-nums">
        <div className="flex items-baseline justify-between gap-s-5">
          <dt className="text-text-3">{how("costEntry")}</dt>
          <dd className="shrink-0 font-bold text-text">{etb(entryFeeSantim)}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-s-5">
          <dt className="text-text-3">
            {how("costBids", { maxBids: String(ladderSantim.length) })}
          </dt>
          <dd className="shrink-0 font-bold text-text">{etb(bidsSantim)}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-s-5">
          <dt className="font-bold text-text">{how("costMax")}</dt>
          <dd className="shrink-0 font-bold text-text">{etb(maxSpendSantim)}</dd>
        </div>
      </dl>
    </section>
  );
}

export function PracticeTour({ step, api = appApi }: { step: TourStep; api?: ApiClient }) {
  const t = useT("practice");
  const common = useT("common");
  const n = STEPS.indexOf(step) + 1;
  const back: `/${string}` = step === "watch" ? "/" : PATH[STEPS[n - 2]!];
  // Each step replaces the last: focus its heading so a screen reader reads it.
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, [step]);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col bg-paper pb-s-8">
      <div className="flex h-13 items-center gap-s-3 pr-s-7 pl-s-1">
        <BackLink
          href={back}
          aria-label={common("back")}
          className="flex min-h-tap-min min-w-tap-min flex-none items-center justify-center rounded-pill text-text focus-ring"
        >
          <ChevronLeftIcon />
        </BackLink>
        <div aria-hidden="true" className="grid flex-1 grid-cols-3 gap-s-2">
          {STEPS.map((s, i) => (
            <span key={s} className={`h-1.5 rounded-pill ${i < n ? "bg-indigo" : "bg-line"}`} />
          ))}
        </div>
        {step !== "done" ? (
          <Link
            href={PATH.done}
            className="flex min-h-tap-min min-w-tap-min flex-none items-center justify-end pl-s-3 text-body-s font-bold text-text focus-ring"
          >
            {t("skip")}
          </Link>
        ) : null}
      </div>
      <div className="flex flex-col px-page-x pt-s-3">
        {step !== "done" ? (
          <>
            <p className="text-micro font-bold tracking-[0.4px] text-link uppercase">
              {t("label", { step: n })}
            </p>
            <h1 ref={heading} tabIndex={-1} className="mt-s-2 text-h2 focus:outline-none">
              {step === "quiz" ? t("qTitle") : t("wTitle")}
            </h1>
            <p className="mt-s-1 text-body-s text-text-3">
              {step === "quiz" ? t("qSub") : t("wSub")}
            </p>
          </>
        ) : null}
        {step === "watch" ? (
          <Watch />
        ) : step === "quiz" ? (
          <Quiz />
        ) : (
          <Done api={api} heading={heading} />
        )}
      </div>
    </main>
  );
}
