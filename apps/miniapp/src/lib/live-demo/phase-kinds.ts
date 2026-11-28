// The contract's phase kinds (B26, `Phase.kind`) for the demo's phases, which the stories' samples don't carry yet:
// the last phase FINAL, the ones before it WARMUP, HEATING, HOT in order (the sim's lobby rule). The V2 room names a
// phase by its kind only (design-spec §2.5, F28a D3), so without them the demo would show no phase word, no red and no
// `phase.soon` banner. A kind the phase already has is kept.
import type { Phase } from "@drop/live";

type PhaseKind = NonNullable<Phase["kind"]>;

const IN_ORDER = ["WARMUP", "HEATING", "HOT"] as const satisfies readonly PhaseKind[];
/** The contract's five defaults, for a drop of five phases (each kind at most once, the last LAST). */
const FIVE = ["WARMUP", "HEATING", "HOT", "FINAL", "LAST"] as const satisfies readonly PhaseKind[];

/** The kind of the phase at `index` of `count`: never the same kind twice (the schema's "each at most once"). */
export function demoKindAt(index: number, count: number): PhaseKind {
  if (count >= FIVE.length) return FIVE[Math.min(index, FIVE.length - 1)]!;
  return index === count - 1 ? "FINAL" : IN_ORDER[index]!;
}

/** The phases with their kinds. */
export function withKinds<P extends { kind?: PhaseKind }>(phases: readonly P[]): P[] {
  return phases.map((phase, index) => ({
    ...phase,
    kind: phase.kind ?? demoKindAt(index, phases.length),
  }));
}
