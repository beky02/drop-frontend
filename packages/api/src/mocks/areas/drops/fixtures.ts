// The sample drops (one live, one upcoming, D1–D4 ended) and the ended ones' results.
import type { components } from "../../../schema";
import { mockHash, mockTagHash } from "../../chain";
import { DAY, ETB, FIXTURE_IDS, HOUR, LADDER, MIN, SEC, sum, type Sample } from "../sample";

type S = components["schemas"];

const PRODUCT_IDS = {
  galaxy: "b0000000-0000-4000-8000-0000000a1700",
  lgTv: "b0000000-0000-4000-8000-000000055000",
} as const;

/** The four phases of the drops made before B26, named (0.13.0 `Phase.kind`). */
export const PHASES: S["Phase"][] = [
  { fromS: 0, resetS: 300, kind: "WARMUP" },
  { fromS: 1200, resetS: 180, kind: "HEATING" },
  { fromS: 2100, resetS: 60, kind: "HOT" },
  { fromS: 2700, resetS: 30, kind: "FINAL" },
];
/** The five defaults (`GET /config` `defaultDrop`, B26): the four above, then Last call 0:10 from 60 min. */
const PHASES_V2: S["Phase"][] = [...PHASES, { fromS: 3600, resetS: 10, kind: "LAST" }];

/** Crockford's base 32 without I, L, O, U (the contract's code alphabet). */
const CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

/** A stable `DR-XXXXX` for a fixture drop, from its uuid's last 25 bits (the fixture ids differ at the end). */
export function dropCode(dropId: string): string {
  let bits = parseInt(dropId.replace(/-/g, "").slice(-7), 16) & 0x1ffffff;
  let code = "";
  for (let i = 0; i < 5; i += 1) {
    code = CROCKFORD[bits & 31] + code;
    bits >>>= 5;
  }
  return `DR-${code}`;
}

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
  extra: Pick<S["Product"], "specs" | "referencePriceSantim" | "warranty" | "category"> &
    Partial<Pick<S["Product"], "description" | "keyFacts" | "highlights">>,
) {
  const images = [placeholderImage(name), placeholderImage(`${name} 2`)];
  return {
    id,
    name,
    // DropSummary.product needs `image`, Product needs `images`; DropDetail is both (contract request 003).
    image: images[0]!,
    images,
    // 0.13.0 (B19): the list's thumbnail and the card's image, admin-given https URLs.
    imageSmall: placeholderImage(`${name} small`),
    imageMedium: placeholderImage(`${name} medium`),
    condition: "NEW" as const,
    referenceSource: "Avg of 3 Addis retailers, 12 Nov",
    retailerReference: "[STORE]",
    // Placeholders like the design's [STORE]: delivery terms are a product decision, not the mock's.
    deliveryTerms: "[DELIVERY TERMS]",
    // 0.13.41 (B33): a product unless the fixture says it's a kit (2–12 items, the whole kit's worth).
    kind: "PRODUCT" as S["ProductKind"],
    items: [] as S["KitItem"][],
    // 0.13.45 (B36): always sent; every photo at 160 px, in `images`' order, the first `imageSmall`. The content is
    // empty unless the fixture gives it (the owner's board samples, request 027).
    imagesSmall: [placeholderImage(`${name} small`), placeholderImage(`${name} 2 small`)],
    description: null as string | null,
    keyFacts: [] as S["KeyFact"][],
    highlights: [] as S["Highlight"][],
    businessIdeas: [] as string[],
    ...extra,
  } satisfies S["Product"] & S["DropSummary"]["product"];
}

export function createFixtures({ at, galaxyStart, lastBidAt }: Sample) {
  const galaxy = product(PRODUCT_IDS.galaxy, "Galaxy A17", {
    specs: { Display: '6.7"', Storage: "128 GB", Memory: "6 GB", Camera: "50 MP" },
    referencePriceSantim: ETB(33000),
    warranty: "1 year",
    category: "PHONE",
    // The owner's board, the phone sample (B36, request 027).
    description:
      "A big-screen phone with a battery that lasts all day and a sharp camera, for everyday use.",
    keyFacts: [
      { value: '6.7"', label: "Screen" },
      { value: "128 GB", label: "Storage" },
      { value: "5,000", label: "mAh battery" },
      { value: "50 MP", label: "Camera" },
    ],
    highlights: [
      { title: "Big screen", line: "6.7-inch display for videos and games." },
      { title: "All-day battery", line: "5,000 mAh with fast charging." },
      { title: "Sharp camera", line: "50 MP main camera for clear photos." },
      { title: "Room for everything", line: "128 GB storage." },
    ],
  });
  const lgTv = product(PRODUCT_IDS.lgTv, 'LG 55" TV', {
    specs: { Screen: '55" 4K UHD', Smart: "webOS", HDMI: "3 ports" },
    referencePriceSantim: ETB(150000),
    warranty: "2 years",
    category: "TV",
    // The owner's board, the TV sample (B36, request 027).
    description:
      "A 55-inch 4K smart TV for the living room. Sharp picture, apps and Wi-Fi built in, so you can watch YouTube and football without an extra box.",
    keyFacts: [
      { value: '55"', label: "Screen" },
      { value: "4K", label: "HDR picture" },
      { value: "Smart", label: "webOS · Wi-Fi" },
      { value: "3 HDMI", label: "+ 2 USB" },
    ],
    highlights: [
      {
        title: "4K picture",
        line: "four times the detail of Full HD, with HDR for brighter colours.",
      },
      { title: "Smart TV", line: "YouTube, Netflix and a browser built in; works on Wi-Fi." },
      {
        title: "Easy to connect",
        line: "3 HDMI and 2 USB ports for a decoder, a console or a flash drive.",
      },
      { title: "Magic remote", line: "point, click, or search with your voice." },
    ],
  });

  const rules = (entryFeeSantim: number, phases = PHASES) => ({
    entryFeeSantim,
    ladderSantim: [...LADDER],
    phases: phases.map((phase) => ({ ...phase })),
    maxDurationS: null, // 0.13.36 (B26c): always null (F68 review C3)
    maxSpendSantim: entryFeeSantim + sum(LADDER),
    // 0.13.45 (B36): always sent.
    joinedLastHour: 0,
  });
  /** 0.13.0's summary fields (B19, B20, B25): the drop's code, whether joining is open now, the first start. */
  const extra = (id: string, joinOpen: boolean) => ({
    code: dropCode(id),
    joinOpen,
    postponedFromStartAt: null,
  });

  // Joining opens two days before each start (0.3.0 `registrationOpensAt`; ops pick it, the design shows none).
  const drops: Record<string, S["DropDetail"]> = {
    [FIXTURE_IDS.galaxy]: {
      id: FIXTURE_IDS.galaxy,
      ...extra(FIXTURE_IDS.galaxy, true),
      status: "LIVE",
      startAt: at(galaxyStart),
      registrationOpensAt: at(galaxyStart - 2 * DAY),
      deadlineAt: at(lastBidAt + 60 * SEC),
      product: galaxy,
      registeredCount: 1284,
      bidCount: 312,
      winnerHandle: null,
      registrationClosesAt: at(galaxyStart),
      // A V2 drop (0.13.0, B26): the five default phases and no hard stop.
      ...rules(ETB(10), PHASES_V2),
      maxDurationS: null,
    },
    [FIXTURE_IDS.lgTv]: {
      id: FIXTURE_IDS.lgTv,
      ...extra(FIXTURE_IDS.lgTv, true),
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
      joinedLastHour: 318, // the board's (B36)
    },
    [FIXTURE_IDS.won]: {
      id: FIXTURE_IDS.won,
      ...extra(FIXTURE_IDS.won, false),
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
      ...extra(FIXTURE_IDS.lost, false),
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
      ...extra(FIXTURE_IDS.cancelled, false),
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
      ...extra(FIXTURE_IDS.noWinner, false),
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

  /**
   * 0.13.9's result fields (B19b): the code, when it ended, how many bid, and the winner's masked number only if they
   * opted in (`showMaskedPhone`; the sample winners, Selam_42 and Abel_77, didn't: the bids fixtures' masks).
   */
  const ended = (id: string, endedAt: string | null, bidderCount: number) => ({
    code: dropCode(id),
    endedAt,
    bidderCount,
    winnerPhoneMask: null,
  });
  const noWinner = { winningBid: null, winnerBidsUsed: null, winnerSpentSantim: null };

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
      ...ended(FIXTURE_IDS.won, at(-3 * DAY + 52 * MIN), 96),
      winningBid: { seq: 287, handle: "Selam_42", acceptedAt: at(-3 * DAY + 51 * MIN) }, // her bid #2, as the ledger has it
      winnerBidsUsed: 2,
      winnerSpentSantim: ETB(10) + LADDER[0]! + LADDER[1]!,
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
      ...ended(FIXTURE_IDS.lost, at(-2 * DAY + 71 * MIN), 133),
      winningBid: { seq: 412, handle: "Abel_77", acceptedAt: at(-2 * DAY + 71 * MIN - 30 * SEC) },
      winnerBidsUsed: 6,
      winnerSpentSantim: ETB(20) + sum(LADDER.slice(0, 6)),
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
      ...ended(FIXTURE_IDS.cancelled, at(-1 * DAY + 25 * MIN), 19),
      ...noWinner,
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
      ...ended(FIXTURE_IDS.noWinner, at(-6 * HOUR + 5 * MIN), 0),
      ...noWinner,
    },
  };

  return { drops, results };
}
