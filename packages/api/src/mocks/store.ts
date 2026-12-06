// The mock server's state: one per createMockApi(), never module-level, so parallel tests (and the browser)
// each get their own. Plain objects, so a test — or Playwright through `window.__dropMocks` — can read and
// change any of it directly. Every area adds its sample data (fixtures.ts), its state and its counters
// (mocks/areas/<area>/store.ts), all 14 listed; each area's helpers are re-exported here.
import * as auth from "./areas/auth/store";
import * as awards from "./areas/awards/store";
import * as bids from "./areas/bids/store";
import * as config from "./areas/config/store";
import * as drops from "./areas/drops/store";
import { build } from "./areas/index";
import * as join from "./areas/join/store";
import * as live from "./areas/live/store";
import * as me from "./areas/me/store";
import * as notifications from "./areas/notifications/store";
import * as polls from "./areas/polls/store";
import * as publicReads from "./areas/public/store";
import * as support from "./areas/support/store";
import * as wallet from "./areas/wallet/store";
import * as winners from "./areas/winners/store";
import { createFixtures } from "./fixtures";
import type { UserOperation } from "./operations";

export { mockUuid } from "./areas/kit";
export { applyMockUser, checkMockUser, mockUserOf, type MockUser } from "./areas/me/store";
export { closeDrop, type DropClose } from "./areas/drops/store";
export { myDropState } from "./areas/join/store";
export { deadlineAfterBid } from "./areas/bids/store";
export { book, ledgerEntry, type TopupOutcome } from "./areas/wallet/store";
export type { LedgerRow, MyDrop } from "./fixtures";

/** One request as the mock server saw it. The bearer token itself is never kept. */
export interface LoggedRequest {
  op: UserOperation;
  method: string;
  /** Resolved path below the base URL, e.g. `/drops/d000…/bids`. */
  path: string;
  query: Record<string, string>;
  idempotencyKey: string | null;
  authenticated: boolean;
  /** The JSON body, or null. */
  body: unknown;
  /** The answer's HTTP status, or "NETWORK" when a scenario made fetch fail. */
  status: number | "NETWORK";
  /** True when a repeated Idempotency-Key got the stored answer back. */
  replayed: boolean;
  /** The scenario that answered, if any (`bid:TOO_LATE`). */
  scenario: string | null;
}

/** A stored 2xx answer, replayed for the same key on the same method and path. */
export interface StoredAnswer {
  status: number;
  body: string;
  contentType: string | null;
  /** A fingerprint of the request body, to refuse the same key with a different body. */
  request: string;
  /** When the first answer was given (the mock's clock, ms): verify's and sign-up's replay windows (0.13.25). */
  atMs: number;
}

export function createMockDb(now: Date) {
  const fixtures = createFixtures(now);
  return {
    ...fixtures,
    ...build(auth.createStore, fixtures),
    ...build(me.createStore, fixtures),
    ...build(drops.createStore, fixtures),
    ...build(join.createStore, fixtures),
    ...build(bids.createStore, fixtures),
    ...build(wallet.createStore, fixtures),
    ...build(awards.createStore, fixtures),
    ...build(support.createStore, fixtures),
    ...build(live.createStore, fixtures),
    ...build(publicReads.createStore, fixtures),
    ...build(config.createStore, fixtures),
    ...build(winners.createStore, fixtures),
    ...build(notifications.createStore, fixtures),
    ...build(polls.createStore, fixtures),
    /** Sequence numbers for the ids the mock hands out: each area's createCounters() (mocks/areas/<area>/store.ts). */
    counters: {
      ...build(auth.createCounters, fixtures),
      ...build(me.createCounters, fixtures),
      ...build(drops.createCounters, fixtures),
      ...build(join.createCounters, fixtures),
      ...build(bids.createCounters, fixtures),
      ...build(wallet.createCounters, fixtures),
      ...build(awards.createCounters, fixtures),
      ...build(support.createCounters, fixtures),
      ...build(live.createCounters, fixtures),
      ...build(publicReads.createCounters, fixtures),
      ...build(config.createCounters, fixtures),
      ...build(winners.createCounters, fixtures),
      ...build(notifications.createCounters, fixtures),
      ...build(polls.createCounters, fixtures),
    },
    idempotency: {} as Record<string, StoredAnswer>,
  };
}

export type MockDb = ReturnType<typeof createMockDb>;
