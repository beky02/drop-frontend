"use client";

import { useT } from "@drop/i18n";
import { cx } from "../../cx";

export type StatusKind = "live" | "upcoming" | "ended";

type StatusPillProps = {
  /** The drop's state as the card shows it. */
  kind: StatusKind;
};

const WORD = { live: "statusLive", upcoming: "statusUpcoming", ended: "statusEnded" } as const;

const LOOK = {
  live: "bg-red text-white",
  upcoming: "bg-indigo text-white",
  ended: "bg-line-soft text-text-3",
} as const;

/**
 * A drop's state on its card (05-design-system §4 "StatusPill"): LIVE red with a white dot, UPCOMING indigo, ENDED
 * grey; 28 px, bold. Caption size (13 px), not the board's 12: the words are Amharic too (design-spec §2 item 2).
 * The word carries the meaning; the colour and the dot only repeat it.
 */
export function StatusPill({ kind }: StatusPillProps) {
  const t = useT("common");
  return (
    <span
      data-status={kind}
      className={cx(
        "inline-flex h-pill-h items-center gap-s-2 rounded-pill px-s-4 text-caption font-bold whitespace-nowrap",
        LOOK[kind],
      )}
    >
      {kind === "live" ? (
        <span data-live-dot aria-hidden="true" className="size-2 shrink-0 rounded-pill bg-white" />
      ) : null}
      {t(WORD[kind])}
    </span>
  );
}
