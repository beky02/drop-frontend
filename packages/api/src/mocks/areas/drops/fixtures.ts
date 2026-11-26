// The sample drops (one live, one upcoming, D1–D4 ended) and the ended ones' results.
import type { components } from "../../../schema";
import { mockHash, mockTagHash } from "../../chain";
import { DAY, ETB, FIXTURE_IDS, HOUR, LADDER, MIN, SEC, sum, type Sample } from "../sample";

type S = components["schemas"];

const PRODUCT_IDS = {
  galaxy: "b0000000-0000-4000-8000-0000000a1700",
  lgTv: "b0000000-0000-4000-8000-000000055000",
} as const;

const PHASES: S["Phase"][] = [
  { fromS: 0, resetS: 300 },
  { fromS: 1200, resetS: 180 },
  { fromS: 2100, resetS: 60 },
  { fromS: 2700, resetS: 30 },
];
const MAX_DURATION_S = 10800;

/**
 * Product images are https URLs on a `.test` host, like the API's (an image allow-list never has to admit
 * `data:`). Nothing answers them in Node; F01d's browser worker serves placeholderImageSvg() for them.
 */
export const PLACEHOLDER_IMAGE_BASE = "https://cdn.drop.test/products/";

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

export function createFixtures({ at, galaxyStart, lastBidAt }: Sample) {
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

  return { drops, results };
}
