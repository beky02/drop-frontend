import type { Schemas } from "@drop/api";

type Status = Schemas["Claim"]["status"];

/** E3's timeline (plan D2): message keys under `claim`, in order. */
export const E3_STEPS = [
  "stepConfirmed",
  "stepCalling",
  "stepAgreed",
  "stepOut",
  "stepDelivered",
] as const;

/** Which screen a claim is on (plan D1). `step` is E3's current step; `E3_STEPS.length` means every step is done. */
export type ClaimView =
  /** E1: confirm the details. */
  | { screen: "confirm" }
  /** E2: "We'll call you". */
  | { screen: "weCall" }
  /** E3: the status timeline. */
  | { screen: "status"; step: number }
  /** G7: two calls went unanswered. */
  | { screen: "unreachable" }
  /** The claim period ended, or the call desk ended the claim. */
  | { screen: "forfeited" };

/** The contract's `Claim` description: status → screen, and where E3's timeline stands. */
export function claimView(status: Status): ClaimView {
  switch (status) {
    case "UNCLAIMED":
      return { screen: "confirm" };
    case "DETAILS_CONFIRMED":
    case "CALLBACK_REQUESTED":
      return { screen: "weCall" };
    case "CALLING":
      return { screen: "status", step: 1 };
    case "DELIVERY_AGREED":
      return { screen: "status", step: 2 };
    case "OUT_FOR_DELIVERY":
      return { screen: "status", step: 3 };
    case "DELIVERED":
      return { screen: "status", step: E3_STEPS.length };
    case "UNREACHABLE":
      return { screen: "unreachable" };
    case "FORFEITED":
      return { screen: "forfeited" };
  }
}

/**
 * Whether `POST /awards/{id}/claim` may still change the number (contract 0.11.0: UNCLAIMED confirms it; then
 * DETAILS_CONFIRMED, CALLING, CALLBACK_REQUESTED and UNREACHABLE; from DELIVERY_AGREED on only on the phone).
 */
export function canChangePhone(status: Status): boolean {
  switch (status) {
    case "UNCLAIMED":
    case "DETAILS_CONFIRMED":
    case "CALLING":
    case "CALLBACK_REQUESTED":
    case "UNREACHABLE":
      return true;
    default:
      return false;
  }
}

/** How often the page asks the server again while it is open (F09 AC 2). */
export const CLAIM_POLL_MS = 30_000;

/** The claim's poll: every 30 s, except once it can't change any more (delivered or forfeited; plan D3). */
export function claimPollMs(status: Status): number | false {
  return status === "DELIVERED" || status === "FORFEITED" ? false : CLAIM_POLL_MS;
}
