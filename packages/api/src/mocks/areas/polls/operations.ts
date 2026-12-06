// "You pick the next prize" (0.13.43 B34a, 0.13.44 B34b): the current poll, shared and token-less, and the vote.
import type { AreaOperations } from "../../operations";

export const OPERATIONS = {
  // Always a 200 `{poll}` (null when none is current); 503 when the server's caps or time limit refuse the read.
  "GET /polls/current": { alias: "currentPoll", errors: { 503: ["INTERNAL"] } },
  // One vote per player per poll, never changed (the contract's order of checks is PATCH /me/preferences').
  "POST /polls/{pollId}/votes": {
    alias: "pollVote",
    errors: {
      401: ["UNAUTHENTICATED"],
      403: ["CONSENT_REQUIRED", "FORBIDDEN"],
      404: ["NOT_FOUND"],
      409: ["ALREADY_VOTED"],
      // The contract's first 410: the poll is over (closed by staff, or past its `endsAt`), final for that poll.
      410: ["POLL_CLOSED"],
      422: ["VALIDATION"],
      429: ["RATE_LIMITED"],
      // KeyBusy: a request with the key still in progress, or the server briefly busy; nothing changed.
      503: ["INTERNAL"],
    },
  },
} as const satisfies AreaOperations;
