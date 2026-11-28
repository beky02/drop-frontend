// What the bid flow asks once: that the user confirmed C1, the max-spend sheet, for a drop (F06b plan B13). Kept in
// this tab's sessionStorage, per `Me.userId` and drop id — no amount — so the next user on this phone gets their own
// (F04d D5), and a reload doesn't ask again.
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

/** What a tap on a biddable button opens: C1, or nothing (the bid goes). */
export type BidStep = "c1" | "send";

/** C1 on a first bid until this user confirmed it in this drop (F06b B13), else the bid goes. */
export function bidStep(
  prompts: BidPrompts,
  { owner, dropId, first }: { owner: string | null; dropId: string; first: boolean },
): BidStep {
  return first && !prompts.confirmed(owner, dropId) ? "c1" : "send";
}

/** The app's. */
export const bidPrompts = createBidPrompts(tabStorage);
