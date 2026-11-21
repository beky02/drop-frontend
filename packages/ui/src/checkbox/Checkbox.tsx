"use client";

import type { ReactNode } from "react";
import { cx } from "../cx";
import { CheckIcon } from "../icons";

type CheckboxProps = {
  label: ReactNode;
  /** The value the caller holds. A tap asks for the other one through `onChange`; it never flips itself. */
  checked: boolean;
  onChange: (checked: boolean) => void;
  /**
   * Locked while the form it belongs to is sending: keeps its value and focus (`aria-disabled`, not `disabled`, which
   * would drop focus) and ignores taps.
   */
  disabled?: boolean;
};

/**
 * A labelled checkbox (A1's "I'm 18 or older"; not in design-spec §3, so drawn for F02c). A native
 * `<input type="checkbox">` inside its `<label>`: the whole row — box and text — is the target, at least 48 px high,
 * and Space toggles it. The box's 6 px corners are below the design's smallest radius (chips, 12 px), which would make
 * a 24 px box a circle and read as a radio button.
 */
export function Checkbox({ label, checked, onChange, disabled = false }: CheckboxProps) {
  return (
    <label
      className={cx(
        "flex min-h-12 items-center gap-3 py-2",
        disabled ? "cursor-default" : "cursor-pointer",
      )}
    >
      <span className="relative flex size-6 shrink-0 items-center justify-center">
        <input
          type="checkbox"
          checked={checked}
          aria-disabled={disabled || undefined}
          onChange={(event) => {
            if (!disabled) onChange(event.target.checked);
          }}
          className={cx(
            "peer absolute inset-0 m-0 size-6 cursor-[inherit] appearance-none rounded-[6px] border-2 bg-white",
            "border-text-2 checked:border-indigo checked:bg-indigo aria-disabled:opacity-60",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo",
          )}
        />
        <CheckIcon className="pointer-events-none relative size-4 text-white opacity-0 peer-checked:opacity-100" />
      </span>
      <span className="text-body text-indigo">{label}</span>
    </label>
  );
}
