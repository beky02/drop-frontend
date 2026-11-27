"use client";

// A switch inside one of Me's groups (H0 Account; the boards draw these rows as links to V1 Settings, which F30a
// deletes: plan D5). The row's layout is RowLink's (36 px icon tile, bold title, caption sub); the switch is the
// design system's (05 §4: 52 × 32, indigo when on) in a 48 px target, named by the row's title and described by its sub.
import { useId, type ReactNode } from "react";

export function SwitchRow({
  icon,
  title,
  sub,
  checked,
  busy = false,
  onChange,
}: {
  icon: ReactNode;
  title: string;
  sub?: string;
  /** The saved value (the server's, or this phone's for a device setting). */
  checked: boolean;
  /** Saving: the switch is locked and keeps showing `checked` until the answer (rule 2). */
  busy?: boolean;
  onChange: (next: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="flex min-h-15 items-center gap-s-5 py-s-2">
      <span
        aria-hidden="true"
        className="flex size-9 shrink-0 items-center justify-center rounded-md bg-line-soft text-text"
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span id={`${id}-title`} className="block text-v2-body font-bold text-text">
          {title}
        </span>
        {sub ? (
          <span id={`${id}-sub`} className="block text-caption text-text-3">
            {sub}
          </span>
        ) : null}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={`${id}-title`}
        aria-describedby={sub ? `${id}-sub` : undefined}
        aria-busy={busy || undefined}
        aria-disabled={busy || undefined}
        onClick={() => {
          if (!busy) onChange(!checked);
        }}
        className="flex h-12 w-14 shrink-0 items-center justify-center rounded-pill focus-ring"
      >
        <span
          aria-hidden="true"
          // Joined as a list: a leading space in a class string is trimmed by the formatter (review Q1 came from it).
          className={[
            "flex h-8 w-13 items-center rounded-pill p-1 transition-colors duration-fast ease-standard",
            checked ? "justify-end bg-indigo" : "justify-start bg-muted",
            busy ? "opacity-60" : "",
          ].join(" ")}
        >
          <span className="size-6 rounded-pill bg-white" />
        </span>
      </button>
    </div>
  );
}
