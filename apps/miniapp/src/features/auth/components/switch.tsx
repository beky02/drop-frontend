"use client";

/**
 * The design system's switch (05 §4: 52 × 32, indigo when on, a white knob) in a 48 px target, named and described by
 * the row's ids. A4's SMS notices (F33; F47's lines).
 */
export function Switch({
  checked,
  onChange,
  labelledBy,
  describedBy,
  disabled = false,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  labelledBy: string;
  describedBy?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      aria-disabled={disabled || undefined}
      onClick={() => {
        if (!disabled) onChange(!checked);
      }}
      className="flex min-h-tap-min min-w-tap-min shrink-0 items-center justify-center rounded-pill focus-ring"
    >
      <span
        aria-hidden="true"
        className={`flex h-8 w-13 items-center rounded-pill p-[3px] ${
          checked ? "justify-end bg-indigo" : "justify-start bg-line-strong"
        }`}
      >
        <span className="size-[26px] rounded-pill bg-white" />
      </span>
    </button>
  );
}
