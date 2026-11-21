"use client";

import { formatCountdown } from "@drop/core-ts";
import { useT } from "@drop/i18n";
import { cx } from "../cx";
import { PHASE_BG, PHASE_NAMES, assertPhase } from "./phases";

export type PhaseBadgeProps = {
  /** The phase the drop is in (`phaseIndex`, 0–3). */
  phaseIndex: number;
  /** What each bid resets the clock to in this phase (`resetS`). */
  resetS: number;
};

/** The app bar's phase badge (design-spec §3): the phase's colour dot, its name and its reset — "Hot · 1:00". */
export function PhaseBadge({ phaseIndex, resetS }: PhaseBadgeProps) {
  assertPhase(phaseIndex);
  const t = useT("live");
  const names = useT("detail");
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-surface px-3 py-1 text-small font-bold text-indigo">
      <span
        aria-hidden="true"
        className={cx("size-2 shrink-0 rounded-full", PHASE_BG[phaseIndex])}
      />
      {t("phaseBadge", {
        phase: names(PHASE_NAMES[phaseIndex]!),
        reset: formatCountdown(resetS * 1000),
      })}
    </span>
  );
}
