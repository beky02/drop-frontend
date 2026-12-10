// The practice pages' words about a real drop's clock (F110 plan D1; F101 D3's way): the board's "starts at 1:00 … 0:45,
// 0:30, 0:20, then 0:10" is a sample, so the numbers are the default drop's own phases (`/config`), each reset as m:ss
// through core-ts. Only when the clock really gets shorter at every phase; otherwise the line without numbers.
import { formatCountdown, type Phase } from "@drop/core-ts";

type Resets = readonly Pick<Phase, "resetS">[] | null | undefined;

/** Whether each phase's reset is shorter than the one before (whole seconds, at least `count` phases). */
function shrinking(phases: Resets, count: number): phases is readonly Pick<Phase, "resetS">[] {
  if (!phases || phases.length < count) return false;
  return phases.every(
    (phase, i) =>
      Number.isSafeInteger(phase.resetS) &&
      phase.resetS > 0 &&
      (i === 0 || phase.resetS < phases[i - 1]!.resetS),
  );
}

const mss = (resetS: number) => formatCountdown(resetS * 1000);

export interface ClockSteps {
  /** The first phase's reset ("5:00"). */
  first: string;
  /** The resets between the first and the last ("3:00", "1:00", "0:30"). */
  rest: string[];
  /** The last phase's reset ("0:10"). */
  last: string;
}

/** The watch step's note: every phase's reset, when there are at least 3 and each is shorter; else null. */
export function clockSteps(phases: Resets): ClockSteps | null {
  if (!shrinking(phases, 3)) return null;
  const all = phases.map((phase) => mss(phase.resetS));
  return { first: all[0]!, rest: all.slice(1, -1), last: all.at(-1)! };
}

/** Done's fourth fact: the first phase's reset, when the clock gets shorter after it; else null. */
export function firstReset(phases: Resets): string | null {
  return shrinking(phases, 2) ? mss(phases[0]!.resetS) : null;
}
