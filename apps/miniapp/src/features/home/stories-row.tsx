"use client";

// The stories row (the boards' V2Home, F26a): round tiles, each to its story (F35's `/story?id=`), only for the
// stories `/story` has lines for (F35: "how"; prices waits on money-copy.md, claim on its copy). All rings indigo: the
// board's grey third ring reads as "seen", and nothing tracks that yet (plan D7).
import { useT } from "@drop/i18n";
import { ClockIcon } from "@drop/ui";
import { TrophyIcon } from "@drop/ui/kit";
import { ShellLink } from "../../shell/shell-link";
import { STORIES as READY } from "../story/stories";

/** The boards' coins (no kit icon): 2 px line, round caps, 24 grid. */
function CoinsIcon() {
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
      className="size-6 shrink-0"
    >
      <circle cx="9" cy="9" r="5" />
      <path d="M15.5 9.5a5 5 0 1 1-6 6" />
    </svg>
  );
}

const STORIES = [
  { id: "how", label: "st1", Icon: () => <ClockIcon className="size-6" /> },
  { id: "prices", label: "st2", Icon: CoinsIcon },
  { id: "claim", label: "st3", Icon: () => <TrophyIcon className="size-6" /> },
] as const;

export function StoriesRow() {
  const t = useT("home");
  return (
    <ul className="-mx-page-x flex gap-s-5 overflow-x-auto px-page-x">
      {STORIES.filter(({ id }) => (READY as readonly string[]).includes(id)).map(
        ({ id, label, Icon }) => (
          <li key={id} className="flex">
            <ShellLink
              href={`/story/?id=${id}`}
              className="flex w-19 flex-col items-center gap-s-2 rounded-md text-center text-micro font-semibold text-text focus-ring"
            >
              <span className="flex size-16 shrink-0 items-center justify-center rounded-pill border-[2.5px] border-indigo p-0.5">
                <span className="flex size-full items-center justify-center rounded-pill bg-indigo-tint text-indigo">
                  <Icon />
                </span>
              </span>
              {t(label)}
            </ShellLink>
          </li>
        ),
      )}
    </ul>
  );
}
