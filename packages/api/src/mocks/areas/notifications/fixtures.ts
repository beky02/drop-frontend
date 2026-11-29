// Selam_42's inbox (F32a): the notices the rest of the sample agrees with, newest first; the outbid and the prize are
// unread (the board's two). The text is the app's: only `type` and `params` are sent.
// - OUTBID: Meron_19's bid in the live Galaxy A17 drop she plays (bid 5 at ETB 10 next);
// - DROP_STARTING: the same drop, 15 minutes before it started (the contract's "starts in 15 minutes");
// - WINNER_ANNOUNCED: Abel_77 won the LG 55" TV drop she played (D2), at its close;
// - PRIZE_WAITING: her unclaimed Galaxy A17 win (D1), at its close.
// The other four types (a cancel, a postpone, a claim update, demo money) would contradict the sample's drops, claim
// and ledger: `otherTypeNotices()` makes them for the tests and screens that draw every type (review C1–C4).
import type { components } from "../../../schema";
import { dropCode } from "../drops/fixtures";
import { DAY, FIXTURE_IDS, HOUR, LADDER, MIN, SEC, type Sample } from "../sample";
import { DEMO_CREDIT_SANTIM } from "../wallet/fixtures";

type S = components["schemas"];

/** The notice's id: stable, a UUID v4 shape (the contract's `format: uuid`). */
const id = (n: number) => `e0000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

const drop = (dropId: string, productName: string) => ({
  dropId,
  dropCode: dropCode(dropId),
  productName,
});

export function createFixtures({ at, lastBidAt, galaxyStart }: Sample) {
  const notifications: S["Notification"][] = [
    {
      id: id(1),
      type: "OUTBID",
      createdAt: at(lastBidAt),
      readAt: null,
      ...drop(FIXTURE_IDS.galaxy, "Galaxy A17"),
      params: { handle: "Meron_19", nextFeeSantim: LADDER[4]! },
    },
    {
      id: id(2),
      type: "DROP_STARTING",
      createdAt: at(galaxyStart - 15 * MIN),
      readAt: at(galaxyStart - 14 * MIN),
      ...drop(FIXTURE_IDS.galaxy, "Galaxy A17"),
      params: { startAt: at(galaxyStart) },
    },
    {
      id: id(3),
      type: "WINNER_ANNOUNCED",
      createdAt: at(-2 * DAY + 71 * MIN + 30 * SEC),
      readAt: at(-2 * DAY + 80 * MIN),
      ...drop(FIXTURE_IDS.lost, 'LG 55" TV'),
      params: { handle: "Abel_77" },
    },
    {
      id: id(5),
      type: "PRIZE_WAITING",
      createdAt: at(-3 * DAY + 52 * MIN + 30 * SEC),
      readAt: null,
      ...drop(FIXTURE_IDS.won, "Galaxy A17"),
      params: {},
    },
  ];
  return { notifications };
}

/**
 * The four types the sample can't hold without contradicting itself, for the row tests and the "every type" screens
 * only (their rows are drawn, the screens they open aren't visited): a cancelled drop's notice (D3, which Selam_42
 * didn't play), the LG 55" TV moved to its own start, a claim update (her claim is still UNCLAIMED), and the sign-up's
 * demo money (her ledger predates it). All read, older than the sample's.
 */
export function otherTypeNotices(at: (offsetMs: number) => string): S["Notification"][] {
  return [
    {
      id: id(4),
      type: "DROP_CANCELLED",
      createdAt: at(-1 * DAY + 10 * MIN),
      readAt: at(-1 * DAY + 20 * MIN),
      ...drop(FIXTURE_IDS.cancelled, "Galaxy A17"),
      // What the server sends (request 023, 0.13.19): that player's `DropResult.refundedSantim` — here as if Selam_42 had
      // played D3 (she didn't: this block contradicts the sample on purpose), the entry and two bids back.
      params: { amountSantim: 1000 + LADDER[0]! + LADDER[1]! },
    },
    {
      id: id(6),
      type: "DROP_POSTPONED",
      createdAt: at(-3 * DAY - 2 * HOUR),
      readAt: at(-3 * DAY - 1 * HOUR),
      ...drop(FIXTURE_IDS.lgTv, 'LG 55" TV'),
      params: { startAt: at(5 * HOUR + 14 * MIN + 30 * SEC), previousStartAt: at(-3 * DAY) },
    },
    {
      id: id(7),
      type: "CLAIM_UPDATE",
      createdAt: at(-3 * DAY + 2 * HOUR),
      readAt: at(-3 * DAY + 3 * HOUR),
      ...drop(FIXTURE_IDS.won, "Galaxy A17"),
      params: { status: "DELIVERY_AGREED" },
    },
    {
      id: id(8),
      type: "DEMO_CREDIT",
      createdAt: at(-5 * DAY),
      readAt: at(-5 * DAY + MIN),
      dropId: null,
      dropCode: null,
      productName: null,
      params: { amountSantim: DEMO_CREDIT_SANTIM },
    },
  ];
}
