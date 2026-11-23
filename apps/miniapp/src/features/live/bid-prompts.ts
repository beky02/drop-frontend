// What the bid flow asks once, kept in this tab's sessionStorage (F06b plan B13): that the user confirmed C1, the
// max-spend sheet, for a drop. A flag per `Me.userId` and drop id — no amount, no token — so the next user on this
// phone sees their own C1 (F04d D5), and a reload doesn't ask again.
import { createTabStore, tabStorage } from "../../lib/tab-store";

const C1 = "drop.bid.c1.";

export interface BidPrompts {
  /** C1 was confirmed ("Got it") by this user in this drop. Never without a user id. */
  confirmed(owner: string | null, dropId: string): boolean;
  /** "Got it": not again in this drop. Without a user id nothing is kept, so C1 shows again. */
  confirm(owner: string | null, dropId: string): void;
}

export function createBidPrompts(storage: () => Storage | undefined): BidPrompts {
  const tab = createTabStore(storage);
  const name = (owner: string, dropId: string) => `${C1}${owner}.${dropId}`;
  return {
    // `undefined` (storage can't say) reads as not confirmed: the sheet shows again, the safe side.
    confirmed: (owner, dropId) => owner !== null && tab.get(name(owner, dropId)) === "1",
    confirm(owner, dropId) {
      if (owner !== null) tab.set(name(owner, dropId), "1");
    },
  };
}

/** The app's. */
export const bidPrompts = createBidPrompts(tabStorage);
