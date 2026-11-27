"use client";

import { useFormatNumber } from "@drop/i18n";
import { cx } from "../../cx";

export type FilterChipOption = { value: string; label: string; count?: number };

type FilterChipsProps = {
  options: FilterChipOption[];
  /** The selected option's value. */
  value: string;
  onChange: (value: string) => void;
  /** The group's name ("Filter drops"). */
  label: string;
  /** Placement on the screen (margins, a bleed to the edges: put the side padding here, inside the scroll box). */
  className?: string;
};

/**
 * A row of filter pills (V2Drops; 05-design-system §4 "FilterChips"): 36 px pills, each a toggle button
 * (`aria-pressed`) with a 48 px hit area (design-spec §2 item 2); the selected one indigo with white text, the others
 * white with a line ring. "Live now · 1" when the option has a count. The row scrolls sideways inside its own box, so
 * the page never does; each button is its own 48 px box, so the row is as tall as its targets.
 */
export function FilterChips({ options, value, onChange, label, className }: FilterChipsProps) {
  const num = useFormatNumber();
  return (
    <div role="group" aria-label={label} className={cx("flex gap-s-3 overflow-x-auto", className)}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(option.value)}
            // The button is the 48 px target itself (checkScreen measures the box, not a pseudo-element: F26b); the
            // 36 px pill is drawn inside it.
            className="flex min-h-tap-min min-w-tap-min shrink-0 items-center justify-center rounded-pill focus-ring"
          >
            <span
              data-pill
              className={cx(
                "flex h-chip-h items-center rounded-pill px-s-6 text-caption whitespace-nowrap tabular-nums",
                "transition-colors duration-fast ease-standard",
                selected
                  ? "bg-indigo font-bold text-white"
                  : "bg-white font-semibold text-text inset-shadow-ring-1",
              )}
            >
              {/* One text, so the name reads as shown ("Live now · 1"); the pill never wraps. */}
              {option.count === undefined ? option.label : `${option.label} · ${num(option.count)}`}
            </span>
          </button>
        );
      })}
    </div>
  );
}
