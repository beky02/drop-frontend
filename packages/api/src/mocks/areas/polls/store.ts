// The votes: the user's choice per poll (one vote each, never changed), the keys that cast them, the closed polls.
import type { components } from "../../../schema";
import type { MockDb } from "../../store";
import type { createFixtures } from "./fixtures";

type S = components["schemas"];

export const createStore = (_fixtures: ReturnType<typeof createFixtures>) => ({
  /** The user's vote per poll id: the option id (one per poll, never changed). */
  pollVotes: {} as Record<string, string>,
  /** Each vote's Idempotency-Key: the key on another poll or with another option is 422 (the contract). */
  pollVoteKeys: {} as Record<string, S["PollChoice"]>,
  /** Polls staff closed: the vote answers 410 whatever the shared read still shows. */
  closedPolls: [] as string[],
});

export const createCounters = () => ({});

/**
 * The options' whole percents as the server works them out: the largest remainder, so they add to exactly 100 when
 * there are votes (ties to the larger count, then the earlier option); all 0 with none.
 */
export function withPercents(poll: S["Poll"]): S["Poll"] {
  const total = poll.options.reduce((sum, option) => sum + option.votes, 0);
  if (total === 0) {
    return { ...poll, totalVotes: 0, options: poll.options.map((o) => ({ ...o, percent: 0 })) };
  }
  const shares = poll.options.map((option, index) => {
    const exact = (option.votes * 100) / total;
    return {
      index,
      floor: Math.floor(exact),
      rest: exact - Math.floor(exact),
      votes: option.votes,
    };
  });
  let left = 100 - shares.reduce((sum, share) => sum + share.floor, 0);
  const order = [...shares].sort(
    (a, b) => b.rest - a.rest || b.votes - a.votes || a.index - b.index,
  );
  const bonus = new Set<number>();
  for (const share of order) {
    if (left <= 0) break;
    bonus.add(share.index);
    left -= 1;
  }
  return {
    ...poll,
    totalVotes: total,
    options: poll.options.map((option, index) => ({
      ...option,
      percent: shares[index]!.floor + (bonus.has(index) ? 1 : 0),
    })),
  };
}

/** The poll `GET /polls/current` shows now: `currentPollId`'s while open (not closed, before its `endsAt`), else null. */
export function currentPoll(
  db: Pick<MockDb, "polls" | "currentPollId" | "closedPolls">,
  now: Date,
): S["Poll"] | null {
  const poll = db.currentPollId ? db.polls[db.currentPollId] : undefined;
  if (!poll || db.closedPolls.includes(poll.id)) return null;
  return Date.parse(poll.endsAt) > now.getTime() ? poll : null;
}

/** `Me.openPollChoice`: the user's vote in the poll shown now, else null (not voted, or no poll current). */
export function openPollChoiceOf(
  db: Pick<MockDb, "polls" | "currentPollId" | "closedPolls" | "pollVotes">,
  now: Date,
): S["PollChoice"] | null {
  const poll = currentPoll(db, now);
  const optionId = poll ? db.pollVotes[poll.id] : undefined;
  return poll && optionId ? { pollId: poll.id, optionId } : null;
}
