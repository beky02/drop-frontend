import { FINAL_DROP_STATUSES, type Schemas } from "@drop/api";

/**
 * Whether a drop status is past the live phase: none goes back to LIVE or PAUSED (the contract's DropStatus). The final
 * ones, and AWARDED and CLOSED, which still move on but never back. On its own so Detail and You're in (an end reads
 * nothing, F75b R5) don't load the cards' cache watcher (`ended-drop.ts`).
 */
export const isEndedStatus = (status: Schemas["DropStatus"]): boolean =>
  status === "AWARDED" || status === "CLOSED" || FINAL_DROP_STATUSES.has(status);
