// A finished practice round's figures for Done (F110 plan D3): the boards put Done after the free round, and its chips
// are the round's (your bids, ETB 0, how long). The round draws Done in place when it ends (F35's way), so its end
// needs no network: practice is client-only (rule 6) and plays offline from Start to Done.

export interface RoundResult {
  /** Your bid was the last when the clock hit 0:00. */
  won: boolean;
  /** How many bids you made (the winning one is the last of them). */
  bids: number;
  /** From Start to 0:00, in whole seconds. */
  seconds: number;
}
