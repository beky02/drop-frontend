// The sample poll (the V3 board's "You pick the next prize"): three prizes, 2,318 votes, 42 / 31 / 27 %, voting ends
// in three days. Selam_42 hasn't voted (the board's signed-in "after the vote" is a test's vote).
import type { components } from "../../../schema";
import { DAY, type Sample } from "../sample";
import { withPercents } from "./store";

type S = components["schemas"];

/** The sample poll's ids: stable, UUID v4 shapes (the contract's `format: uuid`). */
export const POLL_IDS = {
  poll: "90110000-0000-4000-8000-000000000001",
  iphone: "90110000-0000-4000-8000-0000000000a1",
  bajaj: "90110000-0000-4000-8000-0000000000a2",
  juiceBar: "90110000-0000-4000-8000-0000000000a3",
} as const;

export function createFixtures({ at }: Sample) {
  const poll: S["Poll"] = withPercents({
    id: POLL_IDS.poll,
    title: "January's prize",
    endsAt: at(3 * DAY),
    totalVotes: 2318,
    options: [
      { id: POLL_IDS.iphone, label: "iPhone 17", votes: 974, percent: 0 },
      { id: POLL_IDS.bajaj, label: "Bajaj three-wheeler", votes: 719, percent: 0 },
      { id: POLL_IDS.juiceBar, label: "Juice bar kit", votes: 625, percent: 0 },
    ],
  });
  /**
   * The polls the mock knows, by id: the current one is `currentPollId`'s while it is open (not closed, before its
   * `endsAt`); a test sets `currentPollId` to null for `{poll: null}`, or closes one (`closedPolls`) for the vote's 410.
   */
  return {
    polls: { [poll.id]: poll } as Record<string, S["Poll"]>,
    currentPollId: poll.id as string | null,
  };
}
