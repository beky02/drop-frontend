import type { HttpHandler } from "msw";
import { problemResponse, serve } from "../../respond";
import type { HandlerKit } from "../kit";
import { consentRequiredOf } from "../me/fixtures";
import type { OPERATIONS } from "./operations";
import { currentPoll, withPercents } from "./store";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The vote's body exactly as the contract has it, `{optionId: uuid}` and nothing else; else null (422). */
function optionIdOf(body: unknown): string | null {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const fields = Object.keys(body);
  const { optionId } = body as Record<string, unknown>;
  return fields.length === 1 && typeof optionId === "string" && UUID.test(optionId)
    ? optionId
    : null;
}

export function createHandlers({ ctx, http, db, now }: HandlerKit) {
  /**
   * The checks the server makes before it looks at the key (the contract: the body's 422, then the consent's 403), so
   * a reused key with a bad body, or without the current rules, is refused, never replayed (F42, F30e C1).
   */
  ctx.before.set("POST /polls/{pollId}/votes", (body) => {
    if (optionIdOf(body) === null) {
      return problemResponse(422, "VALIDATION", {
        detail: "Send {optionId}, one of the poll's options.",
      });
    }
    if (consentRequiredOf(db().me)) {
      return problemResponse(403, "CONSENT_REQUIRED", {
        detail: "Accept the current rules first.",
      });
    }
    return null;
  });

  return {
    "GET /polls/current": http.get("/polls/current", (info) =>
      serve(ctx, "GET /polls/current", info, () =>
        info.response(200).json({ poll: currentPoll(db(), now()) }),
      ),
    ),
    "POST /polls/{pollId}/votes": http.post("/polls/{pollId}/votes", (info) =>
      serve(ctx, "POST /polls/{pollId}/votes", info, async () => {
        const { pollId } = info.params;
        const optionId = optionIdOf(await info.request.json())!;
        const key = info.request.headers.get("Idempotency-Key")!;
        if (!UUID.test(pollId)) {
          return problemResponse(422, "VALIDATION", { detail: "pollId isn't a UUID." });
        }
        // One key is one vote: the same key on another poll (another path, so no stored answer here) is 422.
        const used = db().pollVoteKeys[key];
        if (used && (used.pollId !== pollId || used.optionId !== optionId)) {
          return problemResponse(422, "VALIDATION", {
            detail: "This Idempotency-Key was already used for a different vote.",
          });
        }
        const poll = db().polls[pollId];
        // Over (closed, or past its end) → 410, final. A poll players never saw → 404: unknown, or neither over nor the
        // current one (at most one poll is open at a time, so any other is one not opened yet; review C1).
        const over =
          poll !== undefined &&
          (db().closedPolls.includes(pollId) || Date.parse(poll.endsAt) <= now().getTime());
        if (!poll || (!over && db().currentPollId !== pollId)) {
          return problemResponse(404, "NOT_FOUND");
        }
        if (over) return problemResponse(410, "POLL_CLOSED");
        if (!poll.options.some((option) => option.id === optionId)) {
          return problemResponse(422, "VALIDATION", {
            detail: "That option isn't one of this poll's.",
          });
        }
        if (db().pollVotes[pollId]) return problemResponse(409, "ALREADY_VOTED");
        const counted = withPercents({
          ...poll,
          options: poll.options.map((option) =>
            option.id === optionId ? { ...option, votes: option.votes + 1 } : option,
          ),
        });
        db().polls[pollId] = counted;
        db().pollVotes[pollId] = optionId;
        db().pollVoteKeys[key] = { pollId, optionId };
        return info.response(201).json({ poll: counted, choice: { pollId, optionId } });
      }),
    ),
  } satisfies Record<keyof typeof OPERATIONS, HttpHandler>;
}
