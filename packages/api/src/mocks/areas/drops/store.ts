// A drop's close, as the server leaves it: its status, its result and, for the winner, a new award.
import type { MockDb } from "../../store";
import { mockHash } from "../../chain";
import { OWN_PHONE } from "../sample";

export const createStore = () => ({});

export const createCounters = () => ({});

/** What a drop's close leaves behind: its `closed` message's fields (contract ws-events). */
export interface DropClose {
  closedAt: string;
  /** null = NO_WINNER. */
  winnerHandle: string | null;
  totalBids: number;
  /** The head of the drop's chain: the last bid's hash, or the genesis hash with no bid. */
  finalHash: string;
}

/** A winner has 14 days from the close to claim (TDD, award; as the fixture's D1). */
const CLAIM_DAYS_MS = 14 * 24 * 3600 * 1000;
/** The contract's hash format (`DropResult.finalHash`, `PublicBid.hash`). */
const HASH = /^[0-9a-f]{64}$/;

/**
 * A drop that closed at 0:00, as the server leaves it (F06h plan D5): AWARDED with a winner, else NO_WINNER, frozen at
 * the close; its result (`mine` from the user's own registration, null for a spectator); and, when the user won, a new
 * UNCLAIMED award for D1's "Claim my prize". The simulated drop and the demo panel's Closed event both close here.
 */
export function closeDrop(db: MockDb, dropId: string, close: DropClose): void {
  const drop = db.drops[dropId];
  if (!drop) throw new Error(`The mock has no drop ${dropId}.`);
  const status = close.winnerHandle === null ? "NO_WINNER" : "AWARDED";
  Object.assign(drop, {
    status,
    winnerHandle: close.winnerHandle,
    bidCount: close.totalBids,
    deadlineAt: close.closedAt,
  });
  // The winner led at the close: MyDropState.isLeader on an AWARDED drop means "you won" (review C3).
  db.leaders[dropId] = close.winnerHandle;
  // The head of the mock's own chain, as `log.csv` ends (its last bid row; the genesis without a bid), whatever the
  // message carried: the demo panel's sample `closed` has a short placeholder (review C1).
  const finalHash =
    db.bids[dropId]?.at(-1)?.hash ?? (HASH.test(close.finalHash) ? close.finalHash : mockHash(0));
  const mine = db.myDrops[dropId];
  const won = mine !== undefined && close.winnerHandle === db.me.handle;
  db.results[dropId] = {
    dropId,
    status,
    winnerHandle: close.winnerHandle,
    closedAt: close.closedAt,
    totalBids: close.totalBids,
    finalHash,
    cancelReason: null,
    refundedSantim: null,
    mine: mine ? { won, bidsUsed: mine.bidsUsed, spentSantim: mine.spentSantim } : null,
  };
  if (!won) {
    delete db.claims[dropId];
    return;
  }
  db.claims[dropId] = {
    dropId,
    status: "UNCLAIMED",
    recipientName: db.me.displayName,
    contactPhone: OWN_PHONE,
    attempts: 0,
    lastAttemptAt: null,
    agreedSlot: null,
    deliveredAt: null,
    claimDeadline: new Date(Date.parse(close.closedAt) + CLAIM_DAYS_MS).toISOString(),
    supportNumber: "[SUPPORT NUMBER]",
  };
}
