// The mock server's state: one per createMockApi(), never module-level, so parallel tests (and the browser)
// each get their own. Plain objects, so a test — or Playwright through `window.__dropMocks` — can read and
// change any of it directly.
import type { components } from "../schema";
import { mockHash } from "./chain";
import {
  OWN_PHONE,
  consentRequiredOf,
  createFixtures,
  type LedgerRow,
  type MyDrop,
} from "./fixtures";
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
    supportCases: [] as { caseId: string; body: unknown }[],
    /** Sequence numbers for ids the mock hands out (sessions, orders, tickets, cases). */
    counters: { session: 0, order: 0, ticket: 0, case: 0, bid: 0, ledger: fixtures.ledger.length },
    idempotency: {} as Record<string, StoredAnswer>,
    /**
     * Sessions (F02b): access tokens `mock-access-<n>` with `n` below `accessTokensValidFrom` answer 401
     * UNAUTHENTICATED on user operations (any other token passes); each refresh token works once (reuse revokes the
     * family, drop-backend B04). Expire every session so far: `db.auth.accessTokensValidFrom = db.counters.session + 1`.
     */
    auth: { accessTokensValidFrom: 0, usedRefreshTokens: [] as string[] },
  };
}

export type MockDb = ReturnType<typeof createMockDb>;

/** The user's own record that a preset can set and that survives a browser reload (F02b): consent and preferences. */
export interface MockUser {
  consentVersion?: S["Me"]["consentVersion"];
  preferences?: Partial<S["Preferences"]>;
}

const LOCALES: readonly S["Preferences"]["locale"][] = ["am", "en", "om"];
const BOOLEAN_PREFERENCES = [
  "showMaskedPhone",
  "remindersEnabled",
  "smsReminders",
  "newDropAlerts",
] as const;

/**
 * A preset as the contract allows it, else throws: sessionStorage and Playwright bypass the types, and the mock
 * must never hold a user the contract can't describe.
 */
export function checkMockUser(value: unknown): MockUser {
  const fail = (why: string): never => {
    throw new Error(`Mock user preset: ${why}.`);
  };
  if (!value || typeof value !== "object" || Array.isArray(value)) fail("must be an object");
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (key !== "consentVersion" && key !== "preferences") {
      fail(`"${key}" isn't one it takes (consentVersion, preferences)`);
    }
  }
  const { consentVersion, preferences } = record;
  if (
    consentVersion !== undefined &&
    consentVersion !== null &&
    typeof consentVersion !== "string"
  ) {
    fail("consentVersion must be a string or null");
  }
  if (preferences !== undefined) {
    if (!preferences || typeof preferences !== "object" || Array.isArray(preferences)) {
      fail("preferences must be an object");
    }
    for (const [key, field] of Object.entries(preferences as Record<string, unknown>)) {
      if (key === "locale") {
        if (!LOCALES.includes(field as S["Preferences"]["locale"])) {
          fail(`preferences.locale must be one of ${LOCALES.join(", ")}`);
        }
      } else if ((BOOLEAN_PREFERENCES as readonly string[]).includes(key)) {
        if (typeof field !== "boolean") fail(`preferences.${key} must be true or false`);
      } else {
        fail(`preferences.${key} isn't a preference`);
      }
    }
  }
  return record as MockUser;
}

/** Applies a preset to fresh sample data. */
export function applyMockUser(db: MockDb, user: MockUser | undefined): MockDb {
  if (!user) return db;
  const { consentVersion, preferences } = checkMockUser(user);
  if (consentVersion !== undefined) {
    db.me.consentVersion = consentVersion;
    db.me.consentRequired = consentRequiredOf(db.me);
  }
  if (preferences) Object.assign(db.me.preferences, preferences);
  return db;
}

/** The user's own record as it is now (a copy). */
export function mockUserOf(db: MockDb): Required<MockUser> {
  return { consentVersion: db.me.consentVersion, preferences: { ...db.me.preferences } };
}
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
    // 0.5.0: nobody leads a cancelled drop.
    isLeader: drop.status !== "CANCELLED" && db.leaders[dropId] === db.me.handle,
  };
}

/** What a drop's close leaves behind: its `closed` message's fields (contract ws-events). */
export interface DropClose {
  closedAt: string;
  /** null = NO_WINNER. */
  winnerHandle: string | null;
  totalBids: number;
  /** The head of the drop's chain: the last bid's hash, or the genesis hash with no bid. */
  finalHash: string;
}

/** A winner has 14 days from the close to claim (TDD, award; as the fixture's D1). */
const CLAIM_DAYS_MS = 14 * 24 * 3600 * 1000;
/** The contract's hash format (`DropResult.finalHash`, `PublicBid.hash`). */
const HASH = /^[0-9a-f]{64}$/;

/**
 * A drop that closed at 0:00, as the server leaves it (F06h plan D5): AWARDED with a winner, else NO_WINNER, frozen at
 * the close; its result (`mine` from the user's own registration, null for a spectator); and, when the user won, a new
 * UNCLAIMED award for D1's "Claim my prize". The simulated drop and the demo panel's Closed event both close here.
 */
export function closeDrop(db: MockDb, dropId: string, close: DropClose): void {
  const drop = db.drops[dropId];
  if (!drop) throw new Error(`The mock has no drop ${dropId}.`);
  const status = close.winnerHandle === null ? "NO_WINNER" : "AWARDED";
  Object.assign(drop, {
    status,
    winnerHandle: close.winnerHandle,
    bidCount: close.totalBids,
    deadlineAt: close.closedAt,
  });
  // The winner led at the close: MyDropState.isLeader on an AWARDED drop means "you won" (review C3).
  db.leaders[dropId] = close.winnerHandle;
  // The head of the mock's own chain, as `log.csv` ends (its last bid row; the genesis without a bid), whatever the
  // message carried: the demo panel's sample `closed` has a short placeholder (review C1).
  const finalHash =
    db.bids[dropId]?.at(-1)?.hash ?? (HASH.test(close.finalHash) ? close.finalHash : mockHash(0));
  const mine = db.myDrops[dropId];
  const won = mine !== undefined && close.winnerHandle === db.me.handle;
  db.results[dropId] = {
    dropId,
    status,
    winnerHandle: close.winnerHandle,
    closedAt: close.closedAt,
    totalBids: close.totalBids,
    finalHash,
    cancelReason: null,
    refundedSantim: null,
    mine: mine ? { won, bidsUsed: mine.bidsUsed, spentSantim: mine.spentSantim } : null,
  };
  if (!won) {
    delete db.claims[dropId];
    return;
  }
  db.claims[dropId] = {
    dropId,
    status: "UNCLAIMED",
    recipientName: db.me.displayName,
    contactPhone: OWN_PHONE,
    attempts: 0,
    lastAttemptAt: null,
    agreedSlot: null,
    deliveredAt: null,
    claimDeadline: new Date(Date.parse(close.closedAt) + CLAIM_DAYS_MS).toISOString(),
    supportNumber: "[SUPPORT NUMBER]",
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
