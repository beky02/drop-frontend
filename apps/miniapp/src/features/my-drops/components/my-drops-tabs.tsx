"use client";

// G2's tabs (boards.md §4.1; F30b plan D7): Active · Finished as a raised white segment on the grey track, built here
// (the kit has no tabs; V1's `Tabs` went with F36). The keyboard behaviour V1's had: ←/→ move and wrap, Home and End go
// to the ends, one tab is in the tab order (roving tabindex), and moving selects (automatic activation: the tab is in
// the URL, `?tab=`). No counts: the contract has no totals (the owner, 28 Nov 2026). 48 px tall (rule 10; the board's
// 40 is a recorded deviation).
import type { MyDropsTab } from "@drop/api";
import { useT } from "@drop/i18n";
import { useId, useRef, type KeyboardEvent, type ReactNode } from "react";

const TABS: readonly MyDropsTab[] = ["active", "finished"];

export function MyDropsTabs({
  tab,
  onChange,
  children,
}: {
  tab: MyDropsTab;
  onChange: (tab: MyDropsTab) => void;
  /** The selected tab's panel. */
  children: ReactNode;
}) {
  const t = useT("myDrops");
  const id = useId();
  const refs = useRef<Record<MyDropsTab, HTMLButtonElement | null>>({
    active: null,
    finished: null,
  });
  const label = (value: MyDropsTab) => (value === "active" ? t("tabActive") : t("tabDone"));

  const move = (next: MyDropsTab) => {
    refs.current[next]?.focus();
    if (next !== tab) onChange(next);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const index = TABS.indexOf(tab);
    const to =
      event.key === "ArrowRight"
        ? TABS[(index + 1) % TABS.length]
        : event.key === "ArrowLeft"
          ? TABS[(index - 1 + TABS.length) % TABS.length]
          : event.key === "Home"
            ? TABS[0]
            : event.key === "End"
              ? TABS[TABS.length - 1]
              : undefined;
    if (to === undefined) return;
    event.preventDefault();
    move(to);
  };

  return (
    <>
      <div
        role="tablist"
        aria-label={t("title")}
        className="mt-s-6 flex gap-s-1 rounded-v2-card bg-line-soft p-s-1"
      >
        {TABS.map((value) => {
          const selected = value === tab;
          return (
            <button
              key={value}
              ref={(node) => {
                refs.current[value] = node;
              }}
              type="button"
              role="tab"
              id={`${id}-${value}`}
              aria-selected={selected}
              aria-controls={`${id}-panel`}
              tabIndex={selected ? 0 : -1}
              onClick={() => move(value)}
              onKeyDown={onKeyDown}
              className={`flex min-h-12 flex-1 items-center justify-center rounded-md text-body-s focus-ring ${
                selected
                  ? "bg-white font-bold text-text shadow-[0_1px_4px_rgba(27,26,58,0.12)]"
                  : "font-semibold text-text-3"
              }`}
            >
              {label(value)}
            </button>
          );
        })}
      </div>
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${tab}`}>
        {children}
      </div>
    </>
  );
}
