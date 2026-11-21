/** A4b's top-up amounts (design-spec §4 A4b: chips 50 / 100 / 200), in santim. */
export const A4B_PRESETS_SANTIM = [5000, 10000, 20000] as const;
const SMALLEST = A4B_PRESETS_SANTIM[0];
const LARGEST = A4B_PRESETS_SANTIM[A4B_PRESETS_SANTIM.length - 1]!;

/**
 * The preset A4b selects for the server's `shortfallSantim`: the smallest that covers it (TDD §5.5 "rounded up to a
 * preset"), so ETB 4 more → ETB 50. Above the largest, the largest — the re-join's answer asks again if it isn't
 * enough. Without a shortfall in the answer (it is optional), the smallest.
 */
export function presetFor(shortfallSantim: number | undefined): number {
  if (shortfallSantim === undefined) return SMALLEST;
  return A4B_PRESETS_SANTIM.find((amount) => amount >= shortfallSantim) ?? LARGEST;
}
