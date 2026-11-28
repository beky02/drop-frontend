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

/**
 * The winner's masked number as the server answers it now (0.13.9: "only if the winner opted in, their current
 * choice"): the user's own win follows `Me.preferences.showMaskedPhone` at read time (keyed on `mine.won`, which a
 * rename doesn't change, review Q5); another winner's is the mask their bids carried; none without a winner. The one
 * place the mocks decide it (the result and `GET /winners`).
 */
export function winnerMaskNow(db: MockDb, result: MockDb["results"][string]): string | null {
  if (result.winnerHandle === null) return null;
  if (result.mine?.won === true) {
    return db.me.preferences.showMaskedPhone ? db.me.phoneMasked : null;
  }
  return result.winnerPhoneMask;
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
  // 0.13.9's fields (B19b), from the mock's own feed: the last bid won; the winner's bids and spend are the user's own
  // when they won, else counted from the feed (at least one: they won with a bid) on the drop's ladder.
  const feed = db.bids[dropId] ?? [];
  const last = feed.at(-1);
  const winner = close.winnerHandle;
  const winnerBids = winner === null ? [] : feed.filter((bid) => bid.handle === winner);
  // Another winner always has a feed row today (the simulated drop's winner leads, the demo's is Meron_19); the floor of
  // one only keeps a contract-valid 1–10 if that ever changes.
  const winnerBidsUsed =
    winner === null
      ? null
      : won
        ? mine.bidsUsed
        : Math.min(drop.ladderSantim.length, Math.max(1, winnerBids.length));
  const winnerSpentSantim =
    winnerBidsUsed === null
      ? null
      : won
        ? mine.spentSantim
        : drop.entryFeeSantim +
          drop.ladderSantim.slice(0, winnerBidsUsed).reduce((total, fee) => total + fee, 0);
  const bidders = new Set(feed.map((bid) => bid.handle)).size;
  db.results[dropId] = {
    dropId,
    code: drop.code,
    status,
    winnerHandle: winner,
    closedAt: close.closedAt,
    endedAt: close.closedAt,
    totalBids: close.totalBids,
    finalHash,
    // The winning bid is the log's last row (the mock's feed numbers on from its seeded count, so its `seq` is the row
    // the log shows); `totalBids` and the close without one.
    winningBid:
      winner === null
        ? null
        : last?.handle === winner
          ? { seq: last.seq, handle: winner, acceptedAt: last.acceptedAt }
          : { seq: close.totalBids, handle: winner, acceptedAt: close.closedAt },
    bidderCount: close.totalBids === 0 ? 0 : Math.max(bidders, winner === null ? 0 : 1),
    winnerBidsUsed,
    winnerSpentSantim,
    // Only with the winner's opt-in: the mask another winner's bids carried; the user's own is decided when it is read
    // (`winnerMaskNow`).
    winnerPhoneMask: winner === null || won ? null : (winnerBids.at(-1)?.phoneMask ?? null),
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
    // 0.13.16: a phone account (no KYC name) types its name at the claim; awards/handlers.ts derives these again.
    nameEditable: db.me.displayName === null,
    detailsEditable: true,
    confirmedAt: null,
    // B23c: the delivery photo is hidden until the winner opts in (PUT …/photo-consent).
    showDeliveryPhoto: false,
    contactPhone: OWN_PHONE,
    attempts: 0,
    lastAttemptAt: null,
    agreedSlot: null,
    deliveredAt: null,
    claimDeadline: new Date(Date.parse(close.closedAt) + CLAIM_DAYS_MS).toISOString(),
    supportNumber: "[SUPPORT NUMBER]",
  };
}
