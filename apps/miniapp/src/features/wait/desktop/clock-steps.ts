// The desktop waiting room's "How the clock works" (F107 plan D11; the owner's board "Desktop · Waiting room"): one row
// per phase of the drop's own `phases`, its reset as the clock reads it (core-ts `formatCountdown`), the dot keyed on
// the phase's `kind` (design-spec §2.5: never on its index) and the board's words by position. Nothing here is a literal
// of the board's sample (1:00 · 0:45 · 0:30 · 0:20 · 0:10): a drop with other resets shows its own.
import { formatCountdown, type PhaseKind } from "@drop/core-ts";

/** The board's words for a row: the first phase, the second, one in between, the last. */
export type StepWord = "phaseFirst" | "phaseSecond" | "phaseThen" | "phaseLast";
/**
 * The dot's colour: HOT amber, FINAL and LAST red (the room's clock is red in both: design-spec §2.5, over the board's
 * orange FINAL dot), the rest (and a null kind) grey.
 */
export type StepTone = "grey" | "amber" | "red";

export interface ClockStep {
  readonly time: string;
  readonly word: StepWord;
  readonly tone: StepTone;
}

const TONES: Partial<Record<PhaseKind, StepTone>> = { HOT: "amber", FINAL: "red", LAST: "red" };

/**
 * The rows for `phases` (the snapshot's, else the drop's read), in order. The first phase says the whole rule ("at the
 * start, each bid puts the clock back to …"); the last says "at the end"; the second "later"; the others "then". One
 * phase is the first.
 */
export function clockSteps(
  phases: readonly { resetS: number; kind?: PhaseKind | null }[],
): ClockStep[] {
  const last = phases.length - 1;
  return phases.map((phase, index) => ({
    time: formatCountdown(phase.resetS * 1000),
    word:
      index === 0
        ? "phaseFirst"
        : index === last
          ? "phaseLast"
          : index === 1
            ? "phaseSecond"
            : "phaseThen",
    tone: (phase.kind ? TONES[phase.kind] : undefined) ?? "grey",
  }));
}
