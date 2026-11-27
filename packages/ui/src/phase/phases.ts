// The drop's phases as the design draws them (design-spec §2, PRD §4.3): by position — Warm-up, Heating, Hot, Final —
// each with its colour. Contract 0.13.0 (B26) adds a fifth, Last call (`kind: "LAST"`); until F27 and F28 draw it,
// today's components show it as Final, in Final's colour (F25 D4, no new copy). A count or index past five is bad
// input.

/** The phase names in `detail.phases`, by index; the fifth (Last call) reads as Final until F27/F28. */
export const PHASE_NAMES = ["phases.0", "phases.1", "phases.2", "phases.3", "phases.3"] as const;

/** Each phase's colour as a fill, a ring and a dot (whole class names, so Tailwind finds them). */
export const PHASE_BG = [
  "bg-phase-1",
  "bg-phase-2",
  "bg-phase-3",
  "bg-phase-4",
  "bg-phase-4",
] as const;
export const PHASE_RING = [
  "ring-phase-1",
  "ring-phase-2",
  "ring-phase-3",
  "ring-phase-4",
  "ring-phase-4",
] as const;

/** Throws `RangeError` unless `index` is a phase the design names (0–4) and, given a count, one of `count` (1–5). */
export function assertPhase(index: number, count: number = PHASE_NAMES.length): void {
  if (!Number.isInteger(count) || count < 1 || count > PHASE_NAMES.length) {
    throw new RangeError(`a drop has 1–${PHASE_NAMES.length} phases, got ${count}`);
  }
  if (!Number.isInteger(index) || index < 0 || index >= count) {
    throw new RangeError(`phase index must be 0–${count - 1}, got ${index}`);
  }
}
