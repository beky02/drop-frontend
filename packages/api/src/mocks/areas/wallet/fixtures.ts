// The sample wallet: ETB 85, and the ledger that adds up to it; and a new phone account's (F25): ETB 1,000 of demo
// money.
import type { components } from "../../../schema";
import { DAY, ETB, FIXTURE_IDS, HOUR, LADDER, MIN, type Sample } from "../sample";
import type { StoredMe } from "../me/fixtures";

type S = components["schemas"];

/**
 * A ledger row before its label is rendered in the user's locale (labels are the design's three rows). 0.13.12's
 * presentation fields (`group`, `reference`, `dropCode`, `productName`, `bidNumber`) are derived from it then
 * (`ledgerEntry`); a row keeps only a reference of its own (a demo credit's).
 */
export type LedgerRow = Omit<
  S["LedgerEntry"],
  "label" | "group" | "reference" | "dropCode" | "productName" | "bidNumber"
> & {
  reference?: S["LedgerEntry"]["reference"];
  labelOf:
    | { kind: "topup" }
    | { kind: "demo" }
    | { kind: "adjustment" }
    | { kind: "entry"; product: string }
    | { kind: "bid"; n: number; product: string }
    /** A refund of an entry (no `n`) or of bid `n` (F34a: a cancelled drop's, one row per debit). */
    | { kind: "refund"; product: string; n?: number };
};

export function createFixtures({ at, galaxyStart, myLastBidAt }: Sample) {
  // Selam_42's bids 1–3 in the live drop (her #4 is in the live feed, at `myLastBidAt`).
  const myGalaxyBidTimes = [galaxyStart + 5 * MIN, galaxyStart + 16 * MIN, galaxyStart + 31 * MIN];

  // History, oldest first, from zero to ETB 85: top-up 100; D1 (entry 10, bids 2 + 3); D2 (entry 20, bid 2);
  // top-up 50; the live Galaxy A17 (entry 10, bids 2 + 3 + 5 + 8).
  let balance = 0;
  let next = 1;
  const history: LedgerRow[] = [];
  const add = (
    type: S["LedgerEntry"]["type"],
    amountSantim: number,
    offsetMs: number,
    labelOf: LedgerRow["labelOf"],
    dropId: string | null = null,
  ) => {
    balance += amountSantim;
    history.push({
      id: `e0000000-0000-4000-8000-${String(next++).padStart(12, "0")}`,
      type,
      amountSantim,
      balanceAfterSantim: balance,
      createdAt: at(offsetMs),
      dropId,
      labelOf,
    });
  };
  const playedIn = (
    dropId: string,
    name: string,
    entry: number,
    bidCount: number,
    times: number[],
  ) => {
    add("ENTRY_FEE_DEBIT", -entry, times[0]!, { kind: "entry", product: name }, dropId);
    for (let n = 1; n <= bidCount; n++) {
      add("BID_DEBIT", -LADDER[n - 1]!, times[n]!, { kind: "bid", n, product: name }, dropId);
    }
  };
  add("TOPUP_CREDIT", ETB(100), -4 * DAY, { kind: "topup" });
  playedIn(FIXTURE_IDS.won, "Galaxy A17", ETB(10), 2, [
    -3 * DAY - 3 * HOUR,
    -3 * DAY + 20 * MIN,
    -3 * DAY + 51 * MIN,
  ]);
  playedIn(FIXTURE_IDS.lost, 'LG 55" TV', ETB(20), 1, [-2 * DAY - 5 * HOUR, -2 * DAY + 9 * MIN]);
  add("TOPUP_CREDIT", ETB(50), -3 * HOUR, { kind: "topup" });
  playedIn(FIXTURE_IDS.galaxy, "Galaxy A17", ETB(10), 4, [
    -2 * HOUR,
    ...myGalaxyBidTimes,
    myLastBidAt,
  ]);
  const ledger = history.reverse(); // newest first, as the API pages it

  return {
    /** freeTokens (always 0) and today's spend live on `me`; the wallet answer is assembled from both. */
    wallet: { balanceSantim: balance, balanceCapSantim: ETB(1000), waitingTopupSantim: 0 },
    ledger,
  };
}

/**
 * A cancelled drop's story (F34a's folds), on the sample's cancelled drop's clock (live from -1 day, cancelled 25 min
 * later): the entry before it, two bids while it was live, then the refunds after the cancel (one row per debit, each
 * with the reference of what it gives back), newest first. They net to zero, so a test or a screen can add them to
 * any ledger without moving its balance (the sample's ETB 85 stays). Selam_42 didn't play the sample's cancelled drop:
 * these are for the screens that draw a refund.
 */
export function cancelledDropLedger(
  { at }: Pick<Sample, "at">,
  balanceSantim: number,
): LedgerRow[] {
  const dropId = FIXTURE_IDS.cancelled;
  const product = "Galaxy A17";
  const rows: [S["LedgerEntry"]["type"], number, number, LedgerRow["labelOf"]][] = [
    ["ENTRY_FEE_DEBIT", -ETB(10), -1 * DAY - 2 * HOUR, { kind: "entry", product }],
    ["BID_DEBIT", -LADDER[0]!, -1 * DAY + 5 * MIN, { kind: "bid", n: 1, product }],
    ["BID_DEBIT", -LADDER[1]!, -1 * DAY + 12 * MIN, { kind: "bid", n: 2, product }],
    ["ENTRY_FEE_REFUND", ETB(10), -1 * DAY + 30 * MIN, { kind: "refund", product }],
    ["DROP_CANCEL_REFUND", LADDER[0]!, -1 * DAY + 30 * MIN, { kind: "refund", product, n: 1 }],
    ["DROP_CANCEL_REFUND", LADDER[1]!, -1 * DAY + 30 * MIN, { kind: "refund", product, n: 2 }],
  ];
  let balance = balanceSantim;
  return rows
    .map(([type, amountSantim, offsetMs, labelOf], i) => {
      balance += amountSantim;
      return {
        id: `e0000000-0000-4000-8000-0000000c${String(i + 1).padStart(4, "0")}`,
        type,
        amountSantim,
        balanceAfterSantim: balance,
        createdAt: at(offsetMs),
        dropId,
        labelOf,
      };
    })
    .reverse();
}

/** The demo money every new phone account gets at sign-up (phase 1, B16a): ETB 1,000 of `TEST_CREDIT`. */
export const DEMO_CREDIT_SANTIM = ETB(1000);

/**
 * A phone account just signed up (phase 1, O30; 0.13.5): one `TEST_CREDIT` row of ETB 1,000 (the history's TOPUP
 * tab, a `DEMO-` reference), the balance it makes, and Me as a new account's (nothing spent, joined or won). The
 * design's sample story keeps its ETB 85 (plan D6): a test or a screen that shows a new account sets `db.wallet`,
 * `db.ledger` and `db.me = me(db.me)` from this.
 */
export function createDemoAccount({ at }: Pick<Sample, "at">) {
  const ledger: LedgerRow[] = [
    {
      id: "e0000000-0000-4000-8000-0000000de000",
      type: "TEST_CREDIT",
      amountSantim: DEMO_CREDIT_SANTIM,
      balanceAfterSantim: DEMO_CREDIT_SANTIM,
      createdAt: at(-10 * MIN),
      dropId: null,
      reference: "DEMO-7F2A9C",
      labelOf: { kind: "demo" },
    },
  ];
  const me = (sample: StoredMe): StoredMe => ({
    ...sample,
    limits: { ...sample.limits, todaySpentSantim: 0, monthSpentSantim: 0 },
    stats: { dropsJoined: 0, wins: 0, monthWins: 0 },
    onboarding: { dropJoined: false, checklistHidden: false },
    entryFeeAcknowledged: false,
  });
  return {
    wallet: {
      balanceSantim: DEMO_CREDIT_SANTIM,
      balanceCapSantim: ETB(1000),
      waitingTopupSantim: 0,
    },
    ledger,
    me,
  };
}
