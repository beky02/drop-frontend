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
 * `<input type="checkbox">` inside its `<label>`: Space toggles it and the whole row is clickable. The input itself is
 * the 48 × 48 px target (transparent); the 24 px box beside it is drawn from its state (`peer-*`), pulled back by half
 * the difference so it lines up with the text above. The box's 6 px corners are below the design's smallest radius
 * (chips, 12 px), which would make a 24 px box a circle and read as a radio button.
 */
export function Checkbox({ label, checked, onChange, disabled = false }: CheckboxProps) {
  return (
    <label
      className={cx(
        "flex min-h-12 items-center py-0.5",
        // Locked: the whole row dims, as a locked ToggleGroup does.
        disabled ? "cursor-default opacity-60" : "cursor-pointer",
      )}
    >
      <span className="relative -ml-3 flex size-12 shrink-0 items-center justify-center">
        <input
          type="checkbox"
          checked={checked}
          aria-disabled={disabled || undefined}
          onChange={(event) => {
            if (!disabled) onChange(event.target.checked);
          }}
          className="peer absolute inset-0 m-0 size-12 cursor-[inherit] appearance-none outline-none"
        />
        <span
          aria-hidden="true"
          className={cx(
            "pointer-events-none flex size-6 items-center justify-center rounded-[6px] border-2 bg-white",
            "border-v1-secondary text-transparent peer-checked:border-indigo peer-checked:bg-indigo peer-checked:text-white",
            "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-indigo",
          )}
        >
          <CheckIcon className="size-4" />
        </span>
      </span>
      <span className="text-body text-indigo">{label}</span>
    </label>
  );
}
