// The mock server's state: one per createMockApi(), never module-level, so parallel tests (and the browser)
// each get their own. Plain objects, so a test — or Playwright through `window.__dropMocks` — can read and
// change any of it directly.
import type { components } from "../schema";
import { createFixtures, type LedgerRow, type MyDrop } from "./fixtures";
import type { UserOperation } from "./operations";

type S = components["schemas"];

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
}

export type TopupOutcome = "PAID" | "FAILED" | "EXPIRED";

export function createMockDb(now: Date) {
  const fixtures = createFixtures(now);
  return {
    ...fixtures,
    topups: {} as Record<string, { order: S["TopupOrder"]; polls: number }>,
    /** How many polls answer PENDING before the order ends (telebirr's payment sheet is still open). */
    topupPendingPolls: 1,
    /** How a top-up ends: PAID credits the balance; FAILED/EXPIRED never do (G4). */
    topupOutcome: "PAID" as TopupOutcome,
    returns: {} as Record<string, { amountSantim: number; status: "PENDING" | "DONE" | "FAILED" }>,
    supportCases: [] as { caseId: string; body: unknown }[],
    /** Sequence numbers for ids the mock hands out (sessions, orders, tickets, cases). */
    counters: { session: 0, order: 0, ticket: 0, case: 0, bid: 0, ledger: fixtures.ledger.length },
    idempotency: {} as Record<string, StoredAnswer>,
  };
}

export type MockDb = ReturnType<typeof createMockDb>;
export type { LedgerRow, MyDrop };

/** A v4-shaped UUID from a counter: stable across runs, unique within one mock server. */
export function mockUuid(prefix: string, n: number): string {
  return `${prefix.padEnd(8, "0").slice(0, 8)}-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

/** The design's ledger rows (docs/design/copy wallet.topupRow, entryRow, bidRow); `om` falls back to English. */
const LABELS = {
  en: {
    topup: () => "Top-up · telebirr",
    entry: (product: string) => `Entry fee · ${product}`,
    bid: (n: number, product: string) => `Bid #${n} · ${product}`,
  },
  am: {
    topup: () => "ሙሌት · telebirr",
    entry: (product: string) => `የመግቢያ ክፍያ · ${product}`,
    bid: (n: number, product: string) => `ቢድ #${n} · ${product}`,
  },
};

export function ledgerEntry(row: LedgerRow, locale: S["Preferences"]["locale"]): S["LedgerEntry"] {
  const labels = locale === "am" ? LABELS.am : LABELS.en;
  const { labelOf, ...entry } = row;
  const label =
    labelOf.kind === "topup"
      ? labels.topup()
      : labelOf.kind === "entry"
        ? labels.entry(labelOf.product)
        : labels.bid(labelOf.n, labelOf.product);
  return { ...entry, label };
}

/** Moves money and keeps the ledger, today's and this month's spend in step. Positive = credit. */
export function book(
  db: MockDb,
  now: Date,
  type: S["LedgerEntry"]["type"],
  amountSantim: number,
  labelOf: LedgerRow["labelOf"],
  dropId: string | null = null,
) {
  db.wallet.balanceSantim += amountSantim;
  if (amountSantim < 0) {
    db.me.limits.todaySpentSantim -= amountSantim;
    db.me.limits.monthSpentSantim -= amountSantim;
    db.wallet.refundableSantim = Math.min(db.wallet.refundableSantim, db.wallet.balanceSantim);
  }
  db.counters.ledger += 1;
  db.ledger.unshift({
    id: mockUuid("e", db.counters.ledger),
    type,
    amountSantim,
    balanceAfterSantim: db.wallet.balanceSantim,
    createdAt: now.toISOString(),
    dropId,
    labelOf,
  });
}

/** MyDropState from what the user did and the drop's ladder (the server's numbers, never the UI's). */
export function myDropState(db: MockDb, dropId: string): S["MyDropState"] {
  const drop = db.drops[dropId];
  const mine = db.myDrops[dropId];
  if (!drop || !mine) {
    return {
      isRegistered: false,
      entryPaidSantim: 0,
      bidsUsed: 0,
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
    spentSantim: mine.spentSantim,
    nextBidNumber: next,
    nextFeeSantim: next === null ? null : (drop.ladderSantim[next - 1] ?? null),
    isLeader: db.leaders[dropId] === db.me.handle,
  };
}

/**
 * The deadline after an accepted bid: max(current, now + the reset of the phase for the elapsed time), capped
 * at the safety stop. A stand-in for the engine (pauses ignored); core-ts owns the real maths (F02 follow-up).
 */
export function deadlineAfterBid(drop: S["DropDetail"], now: Date): string {
  const start = Date.parse(drop.startAt);
  const elapsedS = Math.floor((now.getTime() - start) / 1000);
  const phase = [...drop.phases].reverse().find((p) => p.fromS <= elapsedS) ?? drop.phases[0];
  const current = drop.deadlineAt ? Date.parse(drop.deadlineAt) : 0;
  const reset = now.getTime() + (phase?.resetS ?? 0) * 1000;
  const hardStop = start + drop.maxDurationS * 1000;
  return new Date(Math.min(Math.max(current, reset), hardStop)).toISOString();
}
