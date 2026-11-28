import type { Schemas } from "@drop/api";

type Claim = Schemas["Claim"];
type Status = Claim["status"];

/** The claim's three pages (routes.md H4–H6). */
export type ClaimPath = "/claim" | "/claim/called" | "/claim/status";

/**
 * The page a claim opens on (the contract's `Claim` status → screen; F32b plan D1): H4 to confirm, H5 "we'll call
 * you" while a call is due, H6 for the rest (its timeline, G7 while UNREACHABLE, the forfeited state).
 */
export function pathFor(claim: Pick<Claim, "status">): ClaimPath {
  switch (claim.status) {
    case "UNCLAIMED":
      return "/claim";
    case "DETAILS_CONFIRMED":
    case "CALLBACK_REQUESTED":
      return "/claim/called";
    default:
      return "/claim/status";
  }
}

/**
 * Whether a page may show this claim (plan D1). H4 also takes a claim whose details can still change ("Change name or
 * phone"); H6 takes everything after UNCLAIMED (H5's "See prize status" opens it while a call is due).
 */
export function belongsOn(
  path: ClaimPath,
  claim: Pick<Claim, "status" | "detailsEditable">,
): boolean {
  switch (path) {
    case "/claim":
      return claim.status === "UNCLAIMED" || claim.detailsEditable;
    case "/claim/called":
      return claim.status === "DETAILS_CONFIRMED" || claim.status === "CALLBACK_REQUESTED";
    case "/claim/status":
      return claim.status !== "UNCLAIMED";
  }
}

/** H6's timeline (E3Status; 02-rules §11): message keys under `claimStatus`, in order. */
export const TIMELINE = ["c1", "c2", "c3", "c4"] as const;

/**
 * Where H6's timeline stands (plan D8): the index of the current step; `TIMELINE.length` when every step is done.
 * "Claim received" is done once the details are confirmed; a call is due or being made until delivery is agreed.
 */
export function timelineStep(status: Status): number {
  switch (status) {
    case "DELIVERY_AGREED":
      return 2;
    case "OUT_FOR_DELIVERY":
      return 3;
    case "DELIVERED":
      return TIMELINE.length;
    default:
      return 1;
  }
}

/** How often the page asks the server again while it is open (F09 AC 2). */
export const CLAIM_POLL_MS = 30_000;

/** The claim's poll: every 30 s, except once it can't change any more (delivered or forfeited; F09 plan D3). */
export function claimPollMs(status: Status): number | false {
  return status === "DELIVERED" || status === "FORFEITED" ? false : CLAIM_POLL_MS;
}
