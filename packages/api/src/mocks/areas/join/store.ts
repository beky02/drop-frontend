// The user's own state in a drop, derived from what she did there.
import type { components } from "../../../schema";
import type { MockDb } from "../../store";

type S = components["schemas"];

export const createStore = () => ({});

export const createCounters = () => ({});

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
    // B23b (`x-implemented: false`): the user's own bids from the public log, oldest first — the mock sends them so the
    // bid log's "(you)" can be seen before the server does (F31a).
    bids: (db.bids[dropId] ?? [])
      .filter((bid) => bid.handle === db.me.handle)
      .map((bid) => ({
        bidId: `00000000-0000-4000-8000-${String(bid.seq).padStart(12, "0")}`,
        seq: bid.seq,
        bidNumber: bid.bidNumber,
        feeSantim: drop.ladderSantim[bid.bidNumber - 1] ?? 0,
        paidWith: "BALANCE" as const,
        acceptedAt: bid.acceptedAt,
      })),
  };
}
