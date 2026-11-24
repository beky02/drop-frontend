// The mock server's starting state: the design's sample data (design-spec §4, §5, §8; PRD §5, §9), typed by
// the contract and built from an injected `now`, so every countdown is relative to the test's clock.
// Money is integer santim. Amounts the design shows: balance ETB 85, entry ETB 10, the default
// ladder ETB 2–40 (= contracts/golden/fee_ladder_cases.csv), max spend ETB 168, limits ETB 300 / 2,000.
import type { components } from "../schema";
import { mockHash, mockTagHash, publicBid } from "./chain";

type S = components["schemas"];

/** Stable ids, so tests and screens can link to a drop (`/drop/live?id=${FIXTURE_IDS.galaxy}`). */
export const FIXTURE_IDS = {
  user: "a0000000-0000-4000-8000-000000000042",
  /** Galaxy A17, live (C-states). */
  galaxy: "d0000000-0000-4000-8000-0000000a1700",
  /** LG 55" TV, upcoming (A3, A4). */
  lgTv: "d0000000-0000-4000-8000-000000055000",
  /** D1: an earlier Galaxy A17 drop that Selam_42 won. */
  won: "d0000000-0000-4000-8000-0000000000d1",
  /** D2: an earlier LG 55" TV drop that Abel_77 won. */
  lost: "d0000000-0000-4000-8000-0000000000d2",
  /** D3: cancelled. */
  cancelled: "d0000000-0000-4000-8000-0000000000d3",
  /** D4: closed with no winner. */
  noWinner: "d0000000-0000-4000-8000-0000000000d4",
} as const;

const PRODUCT_IDS = {
  galaxy: "b0000000-0000-4000-8000-0000000a1700",
  lgTv: "b0000000-0000-4000-8000-000000055000",
} as const;

/** The user's own number, from telebirr KYC (F02's bridge mock signs in as it). Shown only to the user (E1/E2). */
export const OWN_PHONE = "+251912345142";

const SEC = 1000;
const MIN = 60 * SEC;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

const ETB = (birr: number) => birr * 100;
const LADDER = [2, 3, 5, 8, 10, 15, 20, 25, 30, 40].map(ETB);
const PHASES: S["Phase"][] = [
  { fromS: 0, resetS: 300 },
  { fromS: 1200, resetS: 180 },
  { fromS: 2100, resetS: 60 },
  { fromS: 2700, resetS: 30 },
];
const MAX_DURATION_S = 10800;
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

/** The other bidders of the ended drops' logs: 48 handles, so 412 bids give each at most 9 (the cap is 10). */
const POOL = [
  "Abebe",
  "Almaz",
  "Bekele",
  "Chaltu",
  "Dawit",
  "Eden",
  "Fikru",
  "Genet",
  "Hana",
  "Kebede",
  "Lidya",
  "Meron",
].flatMap((name) => [11, 23, 56, 88].map((n) => `${name}_${n}`));

/**
 * Product images are https URLs on a `.test` host, like the API's (an image allow-list never has to admit
 * `data:`). Nothing answers them in Node; F01d's browser worker serves placeholderImageSvg() for them.
 */
export const PLACEHOLDER_IMAGE_BASE = "https://cdn.drop.test/products/";

/**
 * The rules version the mock server expects (`Me.currentConsentVersion`): the one the mini-app's consent screen
 * ships (contract 0.2.0). The sample user has accepted it; a first-time user (`consentVersion: null`) has not.
 */
export const CONSENT_VERSION = "2026-11-19";

/** `Me.consentRequired`, as the contract defines it: true while `consentVersion` ≠ `currentConsentVersion`. */
export const consentRequiredOf = (me: Pick<S["Me"], "consentVersion" | "currentConsentVersion">) =>
  me.consentVersion !== me.currentConsentVersion;

const slug = (label: string) =>
  label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

function placeholderImage(label: string): string {
  return `${PLACEHOLDER_IMAGE_BASE}${slug(label)}.svg`;
}

/** A plain grey image well (the design's surface colour) with the product's name. */
export function placeholderImageSvg(label: string): string {
  const text = label.replace(/[<>&"]/g, "");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#EEF1F6"/><text x="200" y="160" font-family="sans-serif" font-size="28" fill="#55557A" text-anchor="middle">${text}</text></svg>`;
}

function product(
  id: string,
  name: string,
  extra: Pick<S["Product"], "specs" | "referencePriceSantim" | "warranty">,
) {
  const images = [placeholderImage(name), placeholderImage(`${name} 2`)];
  return {
    id,
    name,
    // DropSummary.product needs `image`, Product needs `images`; DropDetail is both (contract request 003).
    image: images[0]!,
    images,
    condition: "NEW" as const,
    referenceSource: "Avg of 3 Addis retailers, 12 Nov",
    retailerReference: "[STORE]",
    // Placeholders like the design's [STORE]: delivery terms are a product decision, not the mock's.
    deliveryTerms: "[DELIVERY TERMS]",
    ...extra,
  } satisfies S["Product"] & S["DropSummary"]["product"];
}

/** A ledger row before its label is rendered in the user's locale (labels are the design's three rows). */
export type LedgerRow = Omit<S["LedgerEntry"], "label"> & {
  labelOf:
    | { kind: "topup" }
    | { kind: "entry"; product: string }
    | { kind: "bid"; n: number; product: string };
};

/** What the user did in a drop; MyDropState is derived from it and the drop's ladder. */
export interface MyDrop {
  registeredAt: string;
  entryPaidSantim: number;
  bidsUsed: number;
  spentSantim: number;
}

export function createFixtures(nowDate: Date) {
  const now = nowDate.getTime();
  const at = (offsetMs: number) => new Date(now + offsetMs).toISOString();

  const galaxy = product(PRODUCT_IDS.galaxy, "Galaxy A17", {
    specs: { Display: '6.7"', Storage: "128 GB", Memory: "6 GB", Camera: "50 MP" },
    referencePriceSantim: ETB(33000),
    warranty: "1 year",
  });
  const lgTv = product(PRODUCT_IDS.lgTv, 'LG 55" TV', {
    specs: { Screen: '55" 4K UHD', Smart: "webOS", HDMI: "3 ports" },
    referencePriceSantim: ETB(150000),
    warranty: "2 years",
  });

  const rules = (entryFeeSantim: number) => ({
    entryFeeSantim,
    ladderSantim: [...LADDER],
    phases: PHASES.map((phase) => ({ ...phase })),
    maxDurationS: MAX_DURATION_S,
    maxSpendSantim: entryFeeSantim + sum(LADDER),
  });

  // The live drop: started 40 min ago (phase 3, Hot · 1:00), Meron_19's bid 13 s ago left 0:47 (C5).
  const galaxyStart = -40 * MIN;
  const lastBidAt = -13 * SEC;

  // Joining opens two days before each start (0.3.0 `registrationOpensAt`; ops pick it, the design shows none).
  const drops: Record<string, S["DropDetail"]> = {
    [FIXTURE_IDS.galaxy]: {
      id: FIXTURE_IDS.galaxy,
      status: "LIVE",
      startAt: at(galaxyStart),
      registrationOpensAt: at(galaxyStart - 2 * DAY),
      deadlineAt: at(lastBidAt + 60 * SEC),
      product: galaxy,
      registeredCount: 1284,
      bidCount: 312,
      winnerHandle: null,
      registrationClosesAt: at(galaxyStart),
      ...rules(ETB(10)),
    },
    [FIXTURE_IDS.lgTv]: {
      id: FIXTURE_IDS.lgTv,
      status: "SCHEDULED",
      startAt: at(5 * HOUR + 14 * MIN + 30 * SEC),
      registrationOpensAt: at(5 * HOUR + 14 * MIN + 30 * SEC - 2 * DAY),
      deadlineAt: null,
      product: lgTv,
      registeredCount: 2140,
      bidCount: 0,
      winnerHandle: null,
      registrationClosesAt: at(5 * HOUR + 14 * MIN + 30 * SEC),
      ...rules(ETB(10)),
    },
    [FIXTURE_IDS.won]: {
      id: FIXTURE_IDS.won,
      status: "AWARDED",
      startAt: at(-3 * DAY),
      registrationOpensAt: at(-3 * DAY - 2 * DAY),
      deadlineAt: at(-3 * DAY + 52 * MIN),
      product: galaxy,
      registeredCount: 1180,
      bidCount: 287,
      winnerHandle: "Selam_42",
      registrationClosesAt: at(-3 * DAY),
      ...rules(ETB(10)),
    },
    [FIXTURE_IDS.lost]: {
      id: FIXTURE_IDS.lost,
      status: "AWARDED",
      startAt: at(-2 * DAY),
      registrationOpensAt: at(-2 * DAY - 2 * DAY),
      deadlineAt: at(-2 * DAY + 71 * MIN),
      product: lgTv,
      registeredCount: 2960,
      bidCount: 412,
      winnerHandle: "Abel_77",
      registrationClosesAt: at(-2 * DAY),
      ...rules(ETB(20)),
    },
    [FIXTURE_IDS.cancelled]: {
      id: FIXTURE_IDS.cancelled,
      status: "CANCELLED",
      startAt: at(-1 * DAY),
      registrationOpensAt: at(-1 * DAY - 2 * DAY),
      deadlineAt: null,
      product: galaxy,
      registeredCount: 640,
      bidCount: 41,
      winnerHandle: null,
      registrationClosesAt: at(-1 * DAY),
      ...rules(ETB(10)),
    },
    [FIXTURE_IDS.noWinner]: {
      id: FIXTURE_IDS.noWinner,
      status: "NO_WINNER",
      startAt: at(-6 * HOUR),
      registrationOpensAt: at(-6 * HOUR - 2 * DAY),
      deadlineAt: at(-6 * HOUR + 5 * MIN),
      product: lgTv,
      registeredCount: 310,
      bidCount: 0,
      winnerHandle: null,
      registrationClosesAt: at(-6 * HOUR),
      ...rules(ETB(10)),
    },
  };

  const results: Record<string, S["DropResult"]> = {
    [FIXTURE_IDS.won]: {
      dropId: FIXTURE_IDS.won,
      status: "AWARDED",
      winnerHandle: "Selam_42",
      closedAt: at(-3 * DAY + 52 * MIN),
      totalBids: 287,
      finalHash: mockHash(287), // the last row of its log (F10b D10)
      cancelReason: null,
      refundedSantim: null,
      mine: { won: true, bidsUsed: 2, spentSantim: ETB(10) + LADDER[0]! + LADDER[1]! },
    },
    [FIXTURE_IDS.lost]: {
      dropId: FIXTURE_IDS.lost,
      status: "AWARDED",
      winnerHandle: "Abel_77",
      closedAt: at(-2 * DAY + 71 * MIN),
      totalBids: 412,
      finalHash: mockHash(412),
      cancelReason: null,
      refundedSantim: null,
      mine: { won: false, bidsUsed: 1, spentSantim: ETB(20) + LADDER[0]! },
    },
    // Selam_42 wasn't in D3, so there is no refund for her (the design copy has no ledger label for one). Cancelled
    // after its start (0.12.0): no `closedAt`, and a chain whose head is its last bid (F10b D10).
    [FIXTURE_IDS.cancelled]: {
      dropId: FIXTURE_IDS.cancelled,
      status: "CANCELLED",
      winnerHandle: null,
      closedAt: null,
      totalBids: 41,
      finalHash: mockHash(41),
      cancelReason: "[CANCEL REASON]", // entered by ops when cancelling (PRD §8)
      refundedSantim: null,
      mine: null,
    },
    [FIXTURE_IDS.noWinner]: {
      dropId: FIXTURE_IDS.noWinner,
      status: "NO_WINNER",
      winnerHandle: null,
      closedAt: at(-6 * HOUR + 5 * MIN),
      totalBids: 0,
      finalHash: mockTagHash("d4"),
      cancelReason: null,
      refundedSantim: null,
      mine: null,
    },
  };

  // Selam_42's bids 1–4 in the live drop, the last one (#4) at seq 309, before Meron_19 took the lead.
  const myGalaxyBidTimes = [galaxyStart + 5 * MIN, galaxyStart + 16 * MIN, galaxyStart + 31 * MIN];
  const myDrops: Record<string, MyDrop> = {
    [FIXTURE_IDS.galaxy]: {
      registeredAt: at(-2 * HOUR),
      entryPaidSantim: ETB(10),
      bidsUsed: 4,
      spentSantim: ETB(10) + sum(LADDER.slice(0, 4)),
    },
    [FIXTURE_IDS.won]: {
      registeredAt: at(-3 * DAY - 3 * HOUR),
      entryPaidSantim: ETB(10),
      bidsUsed: 2,
      spentSantim: ETB(10) + sum(LADDER.slice(0, 2)),
    },
    [FIXTURE_IDS.lost]: {
      registeredAt: at(-2 * DAY - 5 * HOUR),
      entryPaidSantim: ETB(20),
      bidsUsed: 1,
      spentSantim: ETB(20) + LADDER[0]!,
    },
  };

  const leaders: Record<string, string | null> = {
    [FIXTURE_IDS.galaxy]: "Meron_19",
    [FIXTURE_IDS.won]: "Selam_42",
    [FIXTURE_IDS.lost]: "Abel_77",
  };

  // The live feed: the last 12 accepted bids, one every 6 s, Meron_19 last. Masks only for those who opted in.
  const masks: Record<string, string | null> = {
    Meron_19: "+251 9•• ••• •19",
    Abel_77: null,
    Hana_08: "+251 9•• ••• •08",
    Dawit_31: null,
    Selam_42: null,
    // Two of the ended drops' bidders opted in too (F10b's bid log shows a mask and "number hidden").
    Almaz_23: "+251 9•• ••• •23",
    Kebede_88: "+251 9•• ••• •88",
  };
  const feed = [
    "Abel_77",
    "Hana_08",
    "Dawit_31",
    "Meron_19",
    "Abel_77",
    "Hana_08",
    "Meron_19",
    "Dawit_31",
    "Selam_42",
    "Abel_77",
    "Hana_08",
    "Meron_19",
  ];
  const bidTime = (i: number) => lastBidAt - (feed.length - 1 - i) * 6 * SEC;
  /**
   * An ended drop's log: `total` bids from a minute after the start to `lastMs`, evenly spaced, by a pool of other
   * bidders (at most 9 bids each), Selam_42's at the rows nearest her `own` times and the winner's last.
   */
  const endedLog = ({
    startMs,
    lastMs,
    total,
    own,
    winner,
  }: {
    startMs: number;
    lastMs: number;
    total: number;
    own: number[];
    winner: string | null;
  }) => {
    const firstMs = startMs + MIN;
    const step = Math.floor((lastMs - firstMs) / (total - 1));
    const timeOf = (i: number) => (i === total - 1 ? lastMs : firstMs + i * step);
    const fixed = new Map<number, string>(
      own.map((ms) => [
        Math.min(total - 2, Math.max(0, Math.round((ms - firstMs) / step))),
        "Selam_42",
      ]),
    );
    if (winner) fixed.set(total - 1, winner);
    let n = 0;
    return Array.from({ length: total }).reduce<S["PublicBid"][]>((rows, _, i) => {
      const handle = fixed.get(i) ?? POOL[n++ % POOL.length]!;
      rows.push(
        publicBid(rows, {
          seq: i + 1,
          handle,
          phoneMask: masks[handle] ?? null,
          acceptedAt: at(timeOf(i)),
        }),
      );
      return rows;
    }, []);
  };
  const bids: Record<string, S["PublicBid"][]> = {
    // The ended drops' whole logs (F10b D10): as many rows as their `totalBids`, Selam_42's bids as in the ledger,
    // the winner's last.
    [FIXTURE_IDS.won]: endedLog({
      startMs: -3 * DAY,
      lastMs: -3 * DAY + 51 * MIN + 30 * SEC,
      total: 287,
      own: [-3 * DAY + 20 * MIN],
      winner: "Selam_42",
    }),
    [FIXTURE_IDS.lost]: endedLog({
      startMs: -2 * DAY,
      lastMs: -2 * DAY + 70 * MIN,
      total: 412,
      own: [-2 * DAY + 9 * MIN],
      winner: "Abel_77",
    }),
    [FIXTURE_IDS.cancelled]: endedLog({
      startMs: -1 * DAY,
      lastMs: -1 * DAY + 19 * MIN,
      total: 41,
      own: [],
      winner: null,
    }),
    [FIXTURE_IDS.galaxy]: feed.reduce<S["PublicBid"][]>((rows, handle, i) => {
      // Selam_42's bid here is her #4 (her first three were before seq 301).
      const known = handle === "Selam_42" ? { bidNumber: 4 } : {};
      rows.push(
        publicBid(rows, {
          seq: 301 + i,
          handle,
          phoneMask: masks[handle] ?? null,
          acceptedAt: at(bidTime(i)),
          ...known,
        }),
      );
      return rows;
    }, []),
  };
  const myLastBidAt = bidTime(feed.indexOf("Selam_42"));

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

  const claims: Record<string, S["Claim"]> = {
    [FIXTURE_IDS.won]: {
      dropId: FIXTURE_IDS.won,
      status: "UNCLAIMED",
      recipientName: "Selam Tesfaye",
      contactPhone: OWN_PHONE,
      attempts: 0,
      lastAttemptAt: null,
      agreedSlot: null,
      deliveredAt: null,
      claimDeadline: at(-3 * DAY + 52 * MIN + 14 * DAY), // closed_at + 14 days (TDD, award)
      supportNumber: "[SUPPORT NUMBER]",
    },
  };

  const me: S["Me"] = {
    userId: FIXTURE_IDS.user,
    handle: "Selam_42",
    displayName: "Selam Tesfaye",
    phoneMasked: "+251 9•• ••• •42",
    kycLevel: 1,
    consentVersion: CONSENT_VERSION,
    consentRequired: false,
    currentConsentVersion: CONSENT_VERSION,
    preferences: {
      locale: "en",
      showMaskedPhone: false,
      remindersEnabled: true,
      smsReminders: false,
      newDropAlerts: false,
    },
    limits: {
      dailyLimitSantim: ETB(300),
      monthlyLimitSantim: ETB(2000),
      todaySpentSantim: myDrops[FIXTURE_IDS.galaxy]!.spentSantim,
      monthSpentSantim: sum(Object.values(myDrops).map((mine) => mine.spentSantim)),
      pendingDailyLimitSantim: null,
      pendingMonthlyLimitSantim: null,
      pendingEffectiveAt: null,
    },
    breakUntil: null,
    excludedUntil: null,
    // Paid bids only (ADR-F09): no tokens. The contract still requires the field (request 018).
    freeTokens: 0,
  };

  return {
    me,
    /** freeTokens (always 0) and today's spend live on `me`; the wallet answer is assembled from both. */
    wallet: { balanceSantim: balance, balanceCapSantim: ETB(1000), waitingTopupSantim: 0 },
    drops,
    results,
    myDrops,
    leaders,
    bids,
    ledger,
    claims,
  };
}

export type Fixtures = ReturnType<typeof createFixtures>;
