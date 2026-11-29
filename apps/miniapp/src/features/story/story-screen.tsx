"use client";

// B2 `/story?id=` (F35; V2Story): a full-screen explainer. Only "how" ships: "prices" is about money and waits on
// money-copy.md, "claim" waits on its copy (asked of the PM, 29 Nov), so both stay out of the row and the count. An
// unknown id opens "how". The illustration's phase line reads the real Hot reset (`/config`'s default drop, else the
// contract's), never the board's 0:30. Close goes back to where the story was opened from, else Home.
import { formatCountdown } from "@drop/core-ts";
import { useLocale, useT, type Locale } from "@drop/i18n";
import { messages as storyCopy } from "@drop/i18n/messages/story";
import { ChevronRightIcon, ClockIcon } from "@drop/ui";
import { Avatar, Button, CloseIcon } from "@drop/ui/kit";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, type MouseEvent } from "react";
import { practiceTerms } from "../practice/use-practice-round";

/** The stories that have approved lines, in the row's order. */
export const STORIES = ["how"] as const;
export type StoryId = (typeof STORIES)[number];

export function storyOf(id: string | null): StoryId {
  return (STORIES as readonly string[]).includes(id ?? "") ? (id as StoryId) : "how";
}

const HOME = "/";

/** `/story?id=` (static export: read with `useSearchParams` inside `<Suspense>`). */
export function StoryRoute() {
  return (
    <Suspense fallback={null}>
      <StoryFromUrl />
    </Suspense>
  );
}

function StoryFromUrl() {
  const params = useSearchParams();
  return <StoryScreen id={storyOf(params.get("id"))} />;
}

export function StoryScreen({ id }: { id: StoryId }) {
  const t = useT("story");
  const common = useT("common");
  const practice = useT("practice");
  const locale = useLocale() as Locale;
  const other: Locale = locale === "am" ? "en" : "am";
  const router = useRouter();
  const client = useQueryClient();
  const index = STORIES.indexOf(id);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), [id]);

  const hot = practiceTerms(client).phases.find((phase) => phase.kind === "HOT");
  const time = hot ? formatCountdown(hot.resetS * 1000) : null;

  /** Back to the page the story was opened from, else Home (opened straight from a link). */
  const close = () => (window.history.length > 1 ? router.back() : router.push(HOME));
  const go = (step: 1 | -1) => {
    const next = STORIES[index + step];
    if (next) router.replace(`/story/?id=${next}`);
    else if (step === 1) close();
  };
  /** A tap on the right half moves on, on the left half back (the board's suggestion); buttons and links act alone. */
  const onTap = (event: MouseEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest("a, button")) return;
    const { left, width } = event.currentTarget.getBoundingClientRect();
    go(event.clientX - left >= width / 2 ? 1 : -1);
  };

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col bg-white">
      <div className="px-s-6 pt-s-5">
        <div
          aria-hidden="true"
          className="grid gap-s-1"
          style={{ gridTemplateColumns: `repeat(${STORIES.length}, minmax(0, 1fr))` }}
        >
          {STORIES.map((story, i) => (
            <span
              key={story}
              className={`h-1 rounded-pill ${i <= index ? "bg-text" : "bg-line"}`}
            />
          ))}
        </div>
        <div className="mt-s-5 flex h-10 items-center gap-s-4">
          <span className="flex size-8 flex-none items-center justify-center rounded-box bg-text text-white">
            <ClockIcon aria-hidden="true" className="size-4" />
          </span>
          <p className="min-w-0 flex-1 text-body-s font-bold text-text">
            {t("title")}{" "}
            <span className="font-semibold text-text-3">
              · {t("count", { n: index + 1, total: STORIES.length })}
            </span>
          </p>
          <button
            type="button"
            onClick={close}
            aria-label={common("close")}
            className="flex size-12 items-center justify-center rounded-pill text-text focus-ring"
          >
            <CloseIcon aria-hidden="true" className="size-5.5" />
          </button>
        </div>
      </div>
      {/* The halves are a touch shortcut only: Next and Skip below do the same for every other way in. */}
      <div className="flex flex-1 flex-col" onClick={onTap}>
        <div className="mx-s-6 mt-s-5 flex h-[330px] flex-col items-center justify-center gap-s-5 rounded-sheet bg-stage">
          <div className="flex h-10 items-center gap-s-3 rounded-pill bg-white pr-s-6 pl-s-2 shadow-card">
            <Avatar nickname="Sara" size="sm" decorative />
            <span className="text-body-s font-bold text-text">{practice("w2")}</span>
          </div>
          {time ? (
            <>
              <div aria-hidden="true" className="flex items-center gap-s-5">
                <span className="flex h-14 items-center rounded-pill bg-disabled-bg px-s-6 text-[30px] font-extrabold text-disabled-text tabular-nums line-through">
                  {formatCountdown(4000)}
                </span>
                <ChevronRightIcon className="size-7 text-text" />
                <span className="flex h-20 items-center rounded-pill bg-white px-s-8 text-[48px] font-extrabold text-text tabular-nums shadow-card inset-shadow-ring-1">
                  {time}
                </span>
              </div>
              <p className="text-caption font-semibold text-text-3">{t("phase", { time })}</p>
            </>
          ) : null}
        </div>
        <div className="px-s-7 pt-s-7">
          <h1 ref={heading} tabIndex={-1} className="text-h1 text-text focus:outline-none">
            {t("main")}
          </h1>
          <p lang={other} className="mt-s-2 text-body-l text-text-3">
            {storyCopy[other].main}
          </p>
          <p className="mt-s-5 text-body-l text-text-2">{t("body")}</p>
        </div>
      </div>
      <div className="flex flex-col gap-s-2 px-s-6 pt-s-5 pb-[calc(var(--spacing-s-7)+env(safe-area-inset-bottom))]">
        <Button variant="strong" onClick={() => go(1)}>
          {t("next")}
        </Button>
        <Button variant="quiet" onClick={close}>
          {t("skip")}
        </Button>
      </div>
    </main>
  );
}
