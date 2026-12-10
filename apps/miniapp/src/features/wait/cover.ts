// "Your ETB X covers N of your M bids" for the waiting room, phone and desktop alike (F29b D3; F107 plan D9): `readiness`
// (core-ts) on the server's numbers, or still being asked for, or failed. Called under the room's boundary: numbers
// outside the contract throw (as V1's card), and cost that list, never the countdown or the hand-over on `started`.
import type { UserState } from "../live/user-state";
import type { CoverState } from "./components/get-ready";
import { readiness } from "./readiness";

export interface Rules {
  ladderSantim: number[];
  entryFeeSantim: number;
  maxSpendSantim: number;
}

/**
 * The cover line's state for the card's user (the socket's `you`, or REST's once answered for this page), or null for no
 * line: the server's numbers don't add up, or no bid is left to place (no line rather than a made-up one).
 */
export function coverOf({
  user,
  userFailed,
  onUserRetry,
  userRetrying,
  rules,
  maxBids,
}: {
  user: UserState | null;
  userFailed: boolean;
  onUserRetry: () => void;
  userRetrying: boolean;
  rules: Rules;
  maxBids: number | undefined;
}): CoverState | null {
  if (!user) {
    return userFailed
      ? { kind: "failed", onRetry: onUserRetry, retrying: userRetrying }
      : { kind: "checking" };
  }
  const ready = readiness({
    ladderSantim: rules.ladderSantim,
    entryFeeSantim: rules.entryFeeSantim,
    spentSantim: user.spentSantim,
    bidsUsed: user.bidsUsed,
    balanceSantim: user.balanceSantim,
    maxBids,
  });
  return ready && ready.total > 0 ? { kind: "known", ready } : null;
}
