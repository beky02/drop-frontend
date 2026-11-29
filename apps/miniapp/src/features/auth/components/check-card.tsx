"use client";

import { CheckIcon } from "@drop/ui";
import type { ReactNode } from "react";

/**
 * The auth screens' tick card (the board V2AuthProfile's "I'm 18 or older…"): a native checkbox, hidden, inside a
 * label drawn as the card, so the whole card is the hit area and the checkbox keeps its role, name and keyboard.
 */
export function CheckCard({
  checked,
  onChange,
  disabled = false,
  children,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <label className="flex min-h-tap-min cursor-pointer items-start gap-s-4 rounded-[14px] bg-white p-s-5 shadow-[inset_0_0_0_1.5px_var(--c-indigo)] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-indigo">
      <input
        type="checkbox"
        className="peer sr-only"
        checked={checked}
        aria-disabled={disabled || undefined}
        onChange={(event) => {
          if (!disabled) onChange(event.target.checked);
        }}
      />
      <span
        aria-hidden="true"
        className={`flex size-[22px] flex-none items-center justify-center rounded-[6px] ${
          checked ? "bg-indigo text-white" : "border-2 border-muted bg-white"
        }`}
      >
        {checked ? <CheckIcon /> : null}
      </span>
      <span className="text-caption text-text">{children}</span>
    </label>
  );
}
