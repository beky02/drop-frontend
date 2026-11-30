// The user's own state in a drop, derived from what she did there.
import type { components } from "../../../schema";
import type { MockDb } from "../../store";

type S = components["schemas"];

export const createStore = () => ({});

export const createCounters = () => ({});

/**
 * A bid's receipt id: the drop's id prefix and the bid's seq, so the 201 and `GET /drops/{id}/me` name the same bid
 * (0.13.31, B23b; F51) and no two drops' bids share one.
 */
export const receiptIdOf = (dropId: string, seq: number) =>
  `${dropId.slice(0, 24)}${String(seq).padStart(12, "0")}`;

/**
 * The user's receipts in a drop: her rows in its log, and any of her bid numbers the log doesn't hold (a fixture's log is a
 * window: the live sample's starts at seq 301, after her first three bids) just below its first seq, a row no one sees, so
 * the list holds `bidsUsed` items as the server's does (F51).
 */
function ownReceipts(
  db: MockDb,
  dropId: string,
  bidsUsed: number,
  registeredAt: string,
): S["MyBidReceipt"][] {
  const drop = db.drops[dropId]!;
  const feed = db.bids[dropId] ?? [];
  const own = feed.filter((bid) => bid.handle === db.me.handle);
  const logged = new Set(own.map((bid) => bid.bidNumber));
  const missing = Array.from({ length: bidsUsed }, (_, i) => i + 1).filter((n) => !logged.has(n));
  const firstSeq = feed[0]?.seq ?? (drop.bidCount ?? 0) + 1;
  const earlier = missing.map((bidNumber, i) => ({
    seq: Math.max(1, firstSeq - missing.length + i),
    bidNumber,
    acceptedAt: new Date(Date.parse(registeredAt) + (i + 1) * 1000).toISOString(),
  }));
  return [...earlier, ...own].slice(-10).map((bid) => ({
    bidId: receiptIdOf(dropId, bid.seq),
    seq: bid.seq,
    bidNumber: bid.bidNumber,
    feeSantim: drop.ladderSantim[bid.bidNumber - 1]!,
    paidWith: "BALANCE" as const,
    acceptedAt: bid.acceptedAt,
  }));
}

/** MyDropState from what the user did and the drop's ladder (the server's numbers, never the UI's). */
export function myDropState(db: MockDb, dropId: string): S["MyDropState"] {
  const drop = db.drops[dropId];
  const mine = db.myDrops[dropId];
  if (!drop || !mine) {
    return {
      isRegistered: false,
      entryPaidSantim: 0,
      bidsUsed: 0,
      // The ladder's length (0.13.13); a drop the mock doesn't have is a 404 before this, so the contract's most.
      maxBids: drop?.ladderSantim.length ?? 10,
      // 0.13.31: no receipts when not registered (also after a cancel's refund).
      bids: [],
      spentSantim: 0,
      nextBidNumber: null,
      nextFeeSantim: null,
      isLeader: false,
    };
  }
  const open = drop.status === "LIVE" || drop.status === "PAUSED" || drop.status === "SCHEDULED";
  const next = open && mine.bidsUsed < drop.ladderSantim.length ? mine.bidsUsed + 1 : null;
  return {
    isRegistered: true,
    entryPaidSantim: mine.entryPaidSantim,
    bidsUsed: mine.bidsUsed,
    maxBids: drop.ladderSantim.length,
    spentSantim: mine.spentSantim,
    nextBidNumber: next,
    nextFeeSantim: next === null ? null : (drop.ladderSantim[next - 1] ?? null),
    // 0.5.0: nobody leads a cancelled drop.
    isLeader: drop.status !== "CANCELLED" && db.leaders[dropId] === db.me.handle,
    // 0.13.31 (B23b): the user's own bids, oldest first, as their 201s gave them (the same id, the ladder's fee), `bidsUsed`
    // of them, the last 10; none once a cancel refunded the drop (the wallet keeps each bid's reference).
    bids:
      drop.status === "CANCELLED" ? [] : ownReceipts(db, dropId, mine.bidsUsed, mine.registeredAt),
  };
}
