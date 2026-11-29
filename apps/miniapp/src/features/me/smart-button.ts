// The Me tab's one smart button (H0; 03-flows §9 as the owner set it for phase 1, 27 Nov 2026: money-copy §7): the
// most urgent thing first, and only one. Pure: the screen passes what it has loaded; `undefined` means "not known
// yet", and the button waits (no flicker from one priority to another while the reads land).
//   1. a prize waiting for the winner (`Me.pendingClaim`) → Claim your prize;
//   2. a live drop the user bid in and is no longer leading → Back to the live drop;
//   3. phase 1 (demo money, `config.money.demo`, and no top-up): the balance can't cover the cheapest open drop's entry
//      (the owner's "low" rule, F26a's cheapest-fee.ts) → Demo balance used up (opens Help & support);
//   4. phase 1, otherwise → Find a drop (opens the Drops tab).
// Both phase-1 lines speak of demo money, so they show only while `/config` says the money is demo (review M1). Phase
// 2's top-up buttons (3 and 4 in the handoff) need approved lines: none yet, so with top-ups on, or real money, nothing
// shows after 1 and 2.
import type { Schemas } from "@drop/api";
import { isBalanceLow } from "../drops/cheapest-fee";

type Row = Pick<
  Schemas["MyDropRow"],
  "dropId" | "code" | "status" | "deadlineAt" | "product" | "mine"
>;

/** A claim's status as `Me.pendingClaim` carries it: never DELIVERED or FORFEITED (0.13.26). */
export type ClaimStatus = NonNullable<Schemas["Me"]["pendingClaim"]>["status"];

/** The statuses that wait on the winner (confirm the details, ask for a call back): Me's yellow badge (F30e). */
export const waitsOnWinner = (status: ClaimStatus) =>
  status === "UNCLAIMED" || status === "UNREACHABLE";

export type SmartButton =
  | { kind: "claim"; dropId: string; code: string; productName: string; status: ClaimStatus }
  | { kind: "outbid"; dropId: string; code: string; productName: string }
  | { kind: "demoLow" }
  | { kind: "find"; balanceSantim: number };

export interface SmartButtonInputs {
  /** `Me.pendingClaim` (0.13.26): the one claim not ended (the one waiting on the winner first), `null` for none. */
  pendingClaim: Schemas["Me"]["pendingClaim"];
  /** `GET /me/drops?tab=active`'s rows; `undefined` until they load (a failed read passes `[]`). */
  activeRows: readonly Row[] | undefined;
  /** `GET /wallet`'s balance; `undefined` until it loads. */
  balanceSantim: number | undefined;
  /** The cheapest open drop's entry fee (`null`: none open); `undefined` until the lists load. */
  cheapestFeeSantim: number | null | undefined;
  /** `/config`'s `flags.topup` (phase 2). */
  topup: boolean;
  /** `/config`'s `money.demo`: the balance is demo money (phase 1). */
  demo: boolean;
}

/**
 * Priority 3's rule, on its own (H1 Wallet shows `money.demoLow` on it too, the owner, 29 Nov 2026): phase 1 (demo money,
 * no top-ups) and the balance can't cover the cheapest open drop's entry. Not known yet: not low.
 */
export function isDemoLow({
  balanceSantim,
  cheapestFeeSantim,
  topup,
  demo,
}: Pick<SmartButtonInputs, "balanceSantim" | "cheapestFeeSantim" | "topup" | "demo">): boolean {
  if (topup || !demo) return false;
  if (balanceSantim === undefined || cheapestFeeSantim === undefined) return false;
  return isBalanceLow(balanceSantim, cheapestFeeSantim);
}

/** Outbid in a live drop: bid at least once, not leading now. A leading or zero-bid row is never urgent. */
export const isOutbidLive = (row: Row) =>
  row.status === "LIVE" && row.mine.bidsUsed > 0 && !row.mine.isLeader;

export function smartButton({
  pendingClaim,
  activeRows,
  balanceSantim,
  cheapestFeeSantim,
  topup,
  demo,
}: SmartButtonInputs): SmartButton | null {
  if (pendingClaim) {
    return {
      kind: "claim",
      dropId: pendingClaim.dropId,
      code: pendingClaim.code, // linked by its code (F41)
      productName: pendingClaim.productName,
      status: pendingClaim.status,
    };
  }
  if (activeRows === undefined) return null;
  const outbid = activeRows.find(isOutbidLive);
  if (outbid) {
    return {
      kind: "outbid",
      dropId: outbid.dropId,
      code: outbid.code, // linked by its code (F41)
      productName: outbid.product.name,
    };
  }
  // Top-ups on or real money: phase 2's lines aren't approved, and the demo lines would be wrong, so nothing.
  if (topup || !demo) return null;
  if (balanceSantim === undefined || cheapestFeeSantim === undefined) return null;
  return isDemoLow({ balanceSantim, cheapestFeeSantim, topup, demo })
    ? { kind: "demoLow" }
    : { kind: "find", balanceSantim };
}
