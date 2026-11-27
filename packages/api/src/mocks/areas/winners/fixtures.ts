// The public winners list (`GET /winners`, B23; F26a): what a winner row needs beyond the drop's result, by drop id.
// The rows themselves come from the sample's awarded drops (handlers.ts), so each links to a result that exists.
import { ETB, FIXTURE_IDS, LADDER } from "../sample";

export type WinnerExtra = {
  /** The winner's bids (1–10). */
  bidsUsed: number;
  /** Entry plus the winner's bids, in santim. */
  spentSantim: number;
  /** Only if the winner opted in (`showMaskedPhone`); null shows "Verified · number hidden". */
  phoneMask: string | null;
};

export function createFixtures() {
  const winnerExtras: Record<string, WinnerExtra> = {
    // Selam_42, the mock user, hasn't opted in (`showMaskedPhone` false).
    [FIXTURE_IDS.won]: {
      bidsUsed: 2,
      spentSantim: ETB(10) + LADDER[0]! + LADDER[1]!,
      phoneMask: null,
    },
    [FIXTURE_IDS.lost]: {
      bidsUsed: 3,
      spentSantim: ETB(20) + LADDER[0]! + LADDER[1]! + LADDER[2]!,
      phoneMask: "+251 9•• ••• •77",
    },
  };
  return { winnerExtras };
}
