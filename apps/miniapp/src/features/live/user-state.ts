// The user's own state in a live drop, from one server answer at a time (F06 plan D1).
import type { Schemas } from "@drop/api";
import type { You } from "@drop/live";

/** What the bar needs about the user. Every field comes from one server answer (`source`), never a tap. */
export interface UserState {
  /** `you` (the socket's private event) or `rest` (`GET /drops/{id}/me` + `/wallet` + `/me`). */
  readonly source: "you" | "rest";
  readonly isRegistered: boolean;
  readonly bidsUsed: number;
  /** Entry fee + bid fees paid from the balance (token bids cost nothing). */
  readonly spentSantim: number;
  /** The bid number F06b sends as `expectedBidNumber`, with `nextFeeSantim` from the same object. */
  readonly nextBidNumber: number | null;
  readonly nextFeeSantim: number | null;
  readonly balanceSantim: number;
  readonly freeTokens: number;
  /** The server's word only; the room also checks the snapshot's leader (plan D2). */
  readonly isLeader: boolean;
  readonly todaySpentSantim: number;
  readonly dailyLimitSantim: number;
  readonly monthSpentSantim: number;
  readonly monthlyLimitSantim: number;
}

/** The REST fallback, all three answered, and when the drop's own state was (`dataUpdatedAt`). */
export interface RestUserState {
  readonly dropMe: Schemas["MyDropState"];
  readonly wallet: Schemas["Wallet"];
  readonly limits: Schemas["Limits"];
  readonly at: number;
}

/** The last `you` this room received, and when (the client's clock: compared with `dataUpdatedAt` only). */
export interface LastYou {
  readonly you: You;
  readonly at: number;
}

function fromYou(you: You): UserState {
  return {
    source: "you",
    isRegistered: you.isRegistered,
    bidsUsed: you.bidsUsed,
    spentSantim: you.spentSantim,
    nextBidNumber: you.nextBidNumber,
    nextFeeSantim: you.nextFeeSantim,
    balanceSantim: you.balanceSantim,
    freeTokens: you.freeTokens,
    isLeader: you.isLeader,
    todaySpentSantim: you.todaySpentSantim,
    dailyLimitSantim: you.dailyLimitSantim,
    monthSpentSantim: you.monthSpentSantim,
    monthlyLimitSantim: you.monthlyLimitSantim,
  };
}

function fromRest({ dropMe, wallet, limits }: RestUserState): UserState {
  return {
    source: "rest",
    // The drop's fields, the fee with its bid number, all from GET /drops/{id}/me (AC 6).
    isRegistered: dropMe.isRegistered,
    bidsUsed: dropMe.bidsUsed,
    spentSantim: dropMe.spentSantim,
    nextBidNumber: dropMe.nextBidNumber,
    nextFeeSantim: dropMe.nextFeeSantim,
    isLeader: dropMe.isLeader,
    balanceSantim: wallet.balanceSantim,
    freeTokens: wallet.freeTokens,
    todaySpentSantim: wallet.todaySpentSantim,
    dailyLimitSantim: wallet.dailyLimitSantim,
    monthSpentSantim: limits.monthSpentSantim,
    monthlyLimitSantim: limits.monthlyLimitSantim,
  };
}

/**
 * The user's state: the live `you` when there is one; after a resubscribe (`you` null until the next one) the newer
 * of the last `you` and the REST answer, so the bar keeps its last state instead of flickering back to an older one
 * or to "Checking your bids…" (F05a note); `null` while nothing has answered.
 */
export function userStateOf({
  you,
  last,
  rest,
}: {
  you: You | null;
  last: LastYou | null;
  rest: RestUserState | null;
}): UserState | null {
  if (you) return fromYou(you);
  // A REST answer wins over the last `you` only when it came later and counts at least its bids: an answer that was
  // already on its way when the `you` came can be from before the bid that `you` reports (L2). Bids only go up in a
  // drop that is still played (a refund ends it).
  const restIsNewer =
    rest !== null && (!last || (rest.at > last.at && rest.dropMe.bidsUsed >= last.you.bidsUsed));
  if (last && !restIsNewer) return fromYou(last.you);
  return rest ? fromRest(rest) : null;
}
