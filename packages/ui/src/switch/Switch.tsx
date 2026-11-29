"use client";

import { useId, type ReactNode } from "react";
import { cx } from "../cx";
import { Spinner } from "../icons";

type SwitchProps = {
  label: ReactNode;
  description?: ReactNode;
  /** The saved value (from the server). A tap asks for the other one through `onChange`; it never flips itself. */
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Saving: keeps showing `checked` with a spinner and `aria-busy` until the answer (rule 2). */
  busy?: boolean;
};

/** A labelled on/off row (design-spec §3 Switch: SMS reminder, drop reminders, show my number). */
export function Switch({ label, description, checked, onChange, busy = false }: SwitchProps) {
  const id = useId();
  return (
    <div className="flex min-h-12 items-center justify-between gap-3 py-3">
      <div className="min-w-0">
        <p id={`${id}-label`} className="text-v2-para text-indigo">
          {label}
        </p>
        {description ? (
          <p id={`${id}-description`} className="text-caption text-text-3">
            {description}
          </p>
        ) : null}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {/* The spinner's slot is always there, so the text doesn't reflow when saving starts. */}
        <span className="size-5">{busy ? <Spinner className="text-text-3" /> : null}</span>
        <button
          type="button"
          role="switch"
          aria-checked={checked}
          aria-labelledby={`${id}-label`}
          aria-describedby={description ? `${id}-description` : undefined}
          aria-busy={busy || undefined}
          aria-disabled={busy || undefined}
          onClick={() => {
            if (!busy) onChange(!checked);
          }}
          className="group flex h-12 w-14 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo"
        >
          <span
            aria-hidden="true"
            className={cx(
              "flex h-7 w-12 items-center rounded-full border-2 p-0.5 transition-colors",
              checked
                ? "justify-end border-indigo bg-indigo"
                : "justify-start border-text-3 bg-line",
            )}
          >
            <span className={cx("size-5 rounded-full", checked ? "bg-white" : "bg-text-3")} />
          </span>
        </button>
      </div>
    </div>
  );
}
