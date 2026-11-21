"use client";

import type { ReactNode } from "react";
import { cx } from "../cx";

export type ToggleOption<V extends string> = {
  value: V;
  /** What the button shows ("EN"). */
  label: ReactNode;
  /** The spoken name when the visible label is short ("English"); it contains the visible text (WCAG 2.5.3). */
  name?: string;
  /** The option's own language, when it names one ("am" for "አማ"). */
  lang?: string;
};

type ToggleGroupProps<V extends string> = {
  /** The group's name, read before the options ("Language"). */
  label: string;
  options: readonly ToggleOption<V>[];
  /** The selected value, held by the caller. A tap on another option asks for it through `onChange`. */
  value: V;
  onChange: (value: V) => void;
  /** Locked (the form it sits in is sending): keeps the selection and focus, ignores taps. */
  disabled?: boolean;
};

/**
 * A small segmented choice between a few options (the language switch "አማ | EN" on A1 and F2; not in design-spec
 * §3, so drawn for F02c). Toggle buttons with `aria-pressed` in a named group, each at least 48 × 48 px; the selected
 * one is the indigo pill (as the bottom nav's active item). A tap on the selected option does nothing.
 */
export function ToggleGroup<V extends string>({
  label,
  options,
  value,
  onChange,
  disabled = false,
}: ToggleGroupProps<V>) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-full bg-surface p-1">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            lang={option.lang}
            aria-label={option.name}
            aria-pressed={selected}
            aria-disabled={disabled || undefined}
            onClick={() => {
              if (!disabled && !selected) onChange(option.value);
            }}
            className={cx(
              "min-h-12 min-w-12 rounded-full px-3 text-body font-bold",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo",
              selected ? "bg-indigo text-white" : "bg-transparent text-indigo",
              disabled && "opacity-60",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
