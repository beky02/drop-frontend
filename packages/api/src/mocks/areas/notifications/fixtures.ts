// Selam_42's inbox (F32a): one notice of each of the contract's 8 types, for the sample's drops, newest first; the
// outbid and the prize are unread (the board's two). The text is the app's: only `type` and `params` are sent. A
// notice's own state (a postponed start, a claim's status) is its own: the drops' and the claim's fixtures don't change.
import type { components } from "../../../schema";
import { dropCode } from "../drops/fixtures";
import { DAY, ETB, FIXTURE_IDS, HOUR, LADDER, MIN, SEC, type Sample } from "../sample";

type S = components["schemas"];

/** The notice's id: stable, a UUID v4 shape (the contract's `format: uuid`). */
const id = (n: number) => `e0000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

export function createFixtures({ at, lastBidAt }: Sample) {
  const drop = (dropId: string, productName: string) => ({
    dropId,
    dropCode: dropCode(dropId),
    productName,
  });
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
      createdAt: at(-2 * HOUR),
      readAt: at(-2 * HOUR + 5 * MIN),
      ...drop(FIXTURE_IDS.lgTv, 'LG 55" TV'),
      params: { startAt: at(5 * HOUR + 14 * MIN + 30 * SEC) },
    },
    {
      id: id(3),
      type: "WINNER_ANNOUNCED",
      createdAt: at(-2 * DAY + 72 * MIN),
      readAt: at(-2 * DAY + 80 * MIN),
      ...drop(FIXTURE_IDS.lost, 'LG 55" TV'),
      params: { handle: "Abel_77" },
    },
    {
      id: id(4),
      type: "DROP_CANCELLED",
      createdAt: at(-1 * DAY + 10 * MIN),
      readAt: at(-1 * DAY + 20 * MIN),
      ...drop(FIXTURE_IDS.cancelled, "Galaxy A17"),
      params: {},
    },
    {
      id: id(5),
      type: "PRIZE_WAITING",
      createdAt: at(-3 * DAY + 53 * MIN),
      readAt: null,
      ...drop(FIXTURE_IDS.won, "Galaxy A17"),
      params: {},
    },
    {
      id: id(6),
      type: "DROP_POSTPONED",
      createdAt: at(-3 * DAY - 2 * HOUR),
      readAt: at(-3 * DAY - 1 * HOUR),
      ...drop(FIXTURE_IDS.lgTv, 'LG 55" TV'),
      params: { startAt: at(5 * HOUR + 14 * MIN), previousStartAt: at(-3 * DAY) },
    },
    {
      id: id(7),
      type: "CLAIM_UPDATE",
      createdAt: at(-4 * DAY),
      readAt: at(-4 * DAY + HOUR),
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
      params: { amountSantim: ETB(1000) },
    },
  ];
  return { notifications };
}
