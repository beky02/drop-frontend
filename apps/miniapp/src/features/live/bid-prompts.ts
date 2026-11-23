// What the bid flow asks once, kept in this tab's sessionStorage, per `Me.userId` and drop id — no amount, no token —
// so the next user on this phone gets their own (F04d D5), and a reload doesn't ask again:
// - that the user confirmed C1, the max-spend sheet, for a drop (F06b plan B13);
// - their answer to "Use free bids first?" for a drop (F06d plan D3, D7).
import { createTabStore, tabStorage } from "../../lib/tab-store";

const C1 = "drop.bid.c1.";
const FREE = "drop.bid.free.";

export interface BidPrompts {
  /** C1 was confirmed ("Got it") by this user in this drop. Never without a user id. */
  confirmed(owner: string | null, dropId: string): boolean;
  /** "Got it": not again in this drop. Without a user id nothing is kept, so C1 shows again. */
  confirm(owner: string | null, dropId: string): void;
  /** This user's answer to "Use free bids first?" in this drop; `undefined` before one (or without a user id). */
  freeFirst(owner: string | null, dropId: string): boolean | undefined;
  /** Keeps the answer. Without a user id nothing is kept (no ask is shown then: `bidStep`). */
  chooseFree(owner: string | null, dropId: string, yes: boolean): void;
  /** Called after every write, so a screen reading an answer shows the new one (`useSyncExternalStore`). */
  subscribe(listener: () => void): () => void;
}

export function createBidPrompts(storage: () => Storage | undefined): BidPrompts {
  const tab = createTabStore(storage);
  const name = (prefix: string, owner: string, dropId: string) => `${prefix}${owner}.${dropId}`;
  return {
    // `undefined` (storage can't say) reads as not confirmed: the sheet shows again, the safe side.
    confirmed: (owner, dropId) => owner !== null && tab.get(name(C1, owner, dropId)) === "1",
    confirm(owner, dropId) {
      if (owner !== null) tab.set(name(C1, owner, dropId), "1");
    },
    freeFirst(owner, dropId) {
      if (owner === null) return undefined;
      const value = tab.get(name(FREE, owner, dropId));
      // Anything but our own two values (storage can't say, or something else wrote it) is no answer: ask.
      return value === "1" ? true : value === "0" ? false : undefined;
    },
    chooseFree(owner, dropId, yes) {
      if (owner !== null) tab.set(name(FREE, owner, dropId), yes ? "1" : "0");
    },
    subscribe: (listener) => tab.subscribe(listener),
  };
}

/** What a tap on a biddable button opens: the ask, C1, or nothing (the bid goes). */
export type BidStep = "ask" | "c1" | "send";

/**
 * The ask while free bids are held and this user hasn't answered for this drop (F06d D4) — never without a user id,
 * whose answer couldn't be kept (D2: the default, yes, applies) — then C1 on a first bid until it is confirmed (F06b
 * B13), else the bid goes.
 */
export function bidStep(
  prompts: BidPrompts,
  {
    owner,
    dropId,
    first,
    freeTokens,
  }: { owner: string | null; dropId: string; first: boolean; freeTokens: number },
): BidStep {
  if (owner !== null && freeTokens > 0 && prompts.freeFirst(owner, dropId) === undefined) {
    return "ask";
  }
  if (first && !prompts.confirmed(owner, dropId)) return "c1";
  return "send";
}

/** The app's. */
export const bidPrompts = createBidPrompts(tabStorage);
