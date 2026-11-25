// What one top-up may be (F07b plan D4, gate Q4 c), in santim: the chips and the custom amount stay within the
// server's room. Integers only; the amounts are formatted at render.

/** B2's chips (design-spec §4 B2, PRD S6: 50 / 100 / 200 / 500). */
export const TOPUP_PRESETS_SANTIM = [5000, 10000, 20000, 50000] as const;
/** One top-up's bounds (`POST /wallet/topups`: `amountSantim` 100..100000). */
export const TOPUP_MIN_SANTIM = 100;
export const TOPUP_MAX_SANTIM = 100_000;

/**
 * The most one top-up may be now: the server's `Wallet.topupRoomSantim` (never cap − balance: it also counts the
 * waiting payments and the open orders), within the contract's maximum. 0 when not even the minimum fits: then no
 * top-up is offered ("Top-ups start at 100: below that, hide them"). A room that isn't a whole number says nothing:
 * the contract's maximum, and the server's 409 BALANCE_CAP decides.
 */
export function topupLimit(roomSantim: number): number {
  if (!Number.isSafeInteger(roomSantim)) return TOPUP_MAX_SANTIM;
  const most = Math.min(roomSantim, TOPUP_MAX_SANTIM);
  return most >= TOPUP_MIN_SANTIM ? most : 0;
}

/** The presets a top-up may be now: never one above the room (contract, join's 409). */
export function chipsWithin(presets: readonly number[], limitSantim: number): number[] {
  return presets.filter((amount) => amount <= limitSantim);
}

/**
 * The chip to select for what is missing: the smallest that covers it (TDD §5.5 "rounded up to a preset"), else the
 * largest there is. Nothing missing said → the smallest. `null` when no chip fits.
 */
export function chipFor(neededSantim: number | undefined, chips: readonly number[]): number | null {
  if (chips.length === 0) return null;
  if (neededSantim === undefined) return chips[0]!;
  return chips.find((amount) => amount >= neededSantim) ?? chips[chips.length - 1]!;
}
