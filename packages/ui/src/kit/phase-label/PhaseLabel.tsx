"use client";

import { formatCountdown } from "@drop/core-ts";
import { useT } from "@drop/i18n";
import { cx } from "../../cx";

/**
 * A phase by its kind (`Phase.kind`, contract 0.13), never its index (design-spec §2 item 5). LAST is the 0:10
 * phase, "Last call".
 */
export type PhaseKind = "WARMUP" | "HEATING" | "HOT" | "FINAL" | "LAST";

const WORD = {
  WARMUP: "phaseWarmup",
  HEATING: "phaseHeating",
  HOT: "phaseHot",
  FINAL: "phaseFinal",
  LAST: "phaseLast",
} as const satisfies Record<PhaseKind, string>;

/** The phases whose clock is red with white digits, and whose phase line is red (design-spec §2 item 5). */
export function isFinalPhase(kind: PhaseKind): boolean {
  return kind === "FINAL" || kind === "LAST";
}

type PhaseLabelProps = {
  phaseKind: PhaseKind;
  /** What each bid puts the clock back to in this phase, in whole seconds (`resetS`). */
  resetS: number;
  /**
   * `chip` (default): the drop card's chip, grey, white with red text in FINAL and LAST. `line`: the plain line under
   * the live room's clock (V2Live), grey, red in FINAL and LAST.
   */
  look?: "chip" | "line";
};

/**
 * The phase as words (05-design-system §4 "PhaseLabel"; V2 of V1's PhaseBadge): the kind's word and what a bid resets
 * the clock to, "Hot · resets to 1:00" (core-ts `formatCountdown`). The word always carries the phase; the red of
 * FINAL and LAST only repeats it. Caption size (13 px), not the board's 12: Amharic.
 */
export function PhaseLabel({ phaseKind, resetS, look = "chip" }: PhaseLabelProps) {
  const t = useT("common");
  const final = isFinalPhase(phaseKind);
  return (
    <span
      data-phase={phaseKind}
      className={cx(
        "text-caption whitespace-nowrap",
        look === "chip"
          ? cx(
              "inline-flex min-h-pill-h items-center rounded-pill px-s-5 font-bold",
              final ? "bg-white text-red-text" : "bg-paper text-text-2 inset-shadow-ring-1",
            )
          : cx("font-semibold", final ? "text-red-text" : "text-text-3"),
      )}
    >
      {t(WORD[phaseKind])} · {t("resetsTo", { time: formatCountdown(resetS * 1000) })}
    </span>
  );
}
