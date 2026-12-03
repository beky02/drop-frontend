import type { HttpHandler } from "msw";
import type { components } from "../../../schema";
import { PROBLEM_INIT, problemBody, problemResponse, serve } from "../../respond";
import { unknownDrop, type HandlerKit } from "../kit";
import { book } from "../wallet/store";
import type { OPERATIONS } from "./operations";
import { myDropState } from "./store";

type S = components["schemas"];

/** The join's 409s the mock answers from its state (FLAG_OFF … LIMIT_REACHED_MONTHLY, in drop-backend's order). */
type Refusal =
  | "FLAG_OFF"
  | "JOIN_CLOSED"
  | "ON_BREAK"
  | "EXCLUDED"
  | "ENTRY_FEE_ACK_REQUIRED"
  | "INSUFFICIENT_FUNDS"
  | "LIMIT_REACHED_DAILY"
  | "LIMIT_REACHED_MONTHLY";

/** The join's optional body: the tick (`{ acknowledgeNonRefundable: true }`, B20), none (null), or anything else. */
async function bodyOf(
  request: Request,
): Promise<{ acknowledgeNonRefundable: true } | null | "invalid"> {
  const text = await request.clone().text();
  if (text === "") return null;
  try {
    const body: unknown = JSON.parse(text);
    const exact =
      body !== null &&
      typeof body === "object" &&
      !Array.isArray(body) &&
      Object.keys(body).length === 1 &&
      (body as { acknowledgeNonRefundable?: unknown }).acknowledgeNonRefundable === true;
    return exact ? { acknowledgeNonRefundable: true } : "invalid";
  } catch {
    return "invalid";
  }
}

/**
 * `Me.stats.dropsJoined` counts each registration (0.13.29, B22e): a join adds one, leaving before the start takes it
 * back (a refunded drop stays counted). GET /me works out `onboarding.dropJoined` from it (F47b). Never below 0: a test
 * may seed counts its registrations don't match.
 */
function countRegistration(me: { stats: S["Me"]["stats"] }, by: 1 | -1) {
  me.stats = { ...me.stats, dropsJoined: Math.max(0, me.stats.dropsJoined + by) };
}

export function createHandlers({ ctx, http, db, now }: HandlerKit) {
  const joinResult = (dropId: string): S["JoinResult"] => {
    const mine = db().myDrops[dropId]!;
    return {
      dropId,
      entryFeeSantim: mine.entryPaidSantim,
      balanceAfterSantim: db().wallet.balanceSantim,
      registeredAt: mine.registeredAt,
    };
  };

  return {
    "POST /drops/{dropId}/registrations": http.post("/drops/{dropId}/registrations", (info) =>
      serve(ctx, "POST /drops/{dropId}/registrations", info, async () => {
        const { dropId } = info.params;
        // The body is exactly `{ acknowledgeNonRefundable: true }` or absent (contract: `additionalProperties: false`,
        // `const: true`); anything else is 422 VALIDATION, before every other answer, the 404 too (drop-backend's
        // CHANGELOG 0.13.18: "a 422 comes before a 404" — the operation's own text doesn't say it; review C2, the sync
        // review C5).
        const body = await bodyOf(info.request);
        if (body === "invalid") {
          return problemResponse(422, "VALIDATION", {
            detail: "the body is {acknowledgeNonRefundable: true} or nothing",
          });
        }
        const drop = db().drops[dropId];
        if (!drop) return unknownDrop();
        const acknowledging = body !== null;
        const reject = (code: Refusal, extras: Parameters<typeof problemBody>[2] = {}) =>
          info.response(409).json(problemBody(409, code, extras), PROBLEM_INIT);
        // drop-backend's order (contract 0.13.13): an existing registration (and a replay, answered by `serve`) first,
        // then FLAG_OFF → JOIN_CLOSED → EXCLUDED → ON_BREAK → ENTRY_FEE_ACK_REQUIRED → INSUFFICIENT_FUNDS →
        // LIMIT_REACHED_DAILY → LIMIT_REACHED_MONTHLY. While safer play is off, ON_BREAK and LIMIT_* are never answered
        // (EXCLUDED is). Scenarios answer before all of this.
        // Already joined with another key: 200 ALREADY_JOINED with the original registration and today's balance
        // (the contract). A fresh answer's balanceAfterSantim is what V2 Detail and You're in show (F57c); one that may
        // be a replay (a kept key, a resend: `serve` answers it as stored) is read again from the wallet. It answers
        // before every 409, closed included (a joined user's repeat on a PAUSED or ended drop is still 200).
        if (db().myDrops[dropId]) return info.response(200).json(joinResult(dropId));
        const { flags } = db().config;
        const me = db().me;
        const fee = drop.entryFeeSantim;
        const t = now().getTime();
        const ahead = (iso: string | null | undefined) => iso != null && Date.parse(iso) > t;
        if (fee > 0 && !flags.paidBidding) {
          return reject("FLAG_OFF", { detail: "paid entry while paid bidding is off" });
        }
        // Open (0.13.0, B20, ADR-019): SCHEDULED from registrationOpensAt (also past startAt until the engine starts
        // it), and LIVE before its deadline; closed while PAUSED, cancelled or over.
        const liveOpen =
          drop.status === "LIVE" && drop.deadlineAt != null && t < Date.parse(drop.deadlineAt);
        if (drop.status !== "SCHEDULED" && !liveOpen) {
          return reject("JOIN_CLOSED", { detail: "registration for this drop is closed" });
        }
        if (drop.status === "SCHEDULED" && t < Date.parse(drop.registrationOpensAt)) {
          return reject("JOIN_CLOSED", {
            detail: `registration opens at ${drop.registrationOpensAt}`,
          });
        }
        // 0.13.13 (B20a): EXCLUDED before ON_BREAK, as the server always checked.
        if (ahead(me.excludedUntil)) return reject("EXCLUDED");
        if (flags.saferPlay && ahead(me.breakUntil)) {
          return reject("ON_BREAK", { breakUntil: me.breakUntil! });
        }
        // The one-time tick (B20): until the account has acknowledged once, a join must carry it. Absent counts as not.
        if (me.entryFeeAcknowledged !== true && !acknowledging) {
          return reject("ENTRY_FEE_ACK_REQUIRED");
        }
        const { balanceSantim } = db().wallet;
        if (balanceSantim < fee) {
          return reject("INSUFFICIENT_FUNDS", { shortfallSantim: fee - balanceSantim });
        }
        if (flags.saferPlay) {
          const { limits } = me;
          const over = (limit: number | null, spent: number) =>
            limit !== null && spent + fee > limit;
          if (over(limits.dailyLimitSantim, limits.todaySpentSantim)) {
            return reject("LIMIT_REACHED_DAILY");
          }
          if (over(limits.monthlyLimitSantim, limits.monthSpentSantim)) {
            return reject("LIMIT_REACHED_MONTHLY");
          }
        }
        if (fee > 0) {
          book(
            db(),
            now(),
            "ENTRY_FEE_DEBIT",
            -fee,
            { kind: "entry", product: drop.product.name },
            dropId,
          );
        }
        db().myDrops[dropId] = {
          registeredAt: now().toISOString(),
          entryPaidSantim: fee,
          bidsUsed: 0,
          spentSantim: fee,
        };
        drop.registeredCount += 1;
        countRegistration(me, +1);
        // Only a join that succeeds records the tick (a refusal stores nothing).
        if (acknowledging) me.entryFeeAcknowledged = true;
        return info.response(201).json(joinResult(dropId));
      }),
    ),

    "DELETE /drops/{dropId}/registrations": http.delete("/drops/{dropId}/registrations", (info) =>
      serve(ctx, "DELETE /drops/{dropId}/registrations", info, () => {
        const { dropId } = info.params;
        const drop = db().drops[dropId];
        if (!drop) return unknownDrop();
        // drop-backend's order: closed first (not SCHEDULED, or the start has passed), then a paid entry.
        if (
          drop.status !== "SCHEDULED" ||
          now().getTime() >= Date.parse(drop.registrationClosesAt)
        ) {
          return info.response(409).json(problemBody(409, "JOIN_CLOSED"), PROBLEM_INIT);
        }
        const mine = db().myDrops[dropId];
        // "Only if no entry fee was paid": any money spent in the drop (a paid bid in a free-entry drop too) keeps
        // the registration — leaving would reset bidsUsed while the ledger keeps the debits.
        if (mine && mine.spentSantim > 0) {
          return info.response(409).json(problemBody(409, "CANNOT_LEAVE_PAID"), PROBLEM_INIT);
        }
        if (mine) {
          delete db().myDrops[dropId];
          drop.registeredCount -= 1;
          countRegistration(db().me, -1);
        }
        return info.response(204).empty();
      }),
    ),

    "GET /drops/{dropId}/me": http.get("/drops/{dropId}/me", (info) =>
      serve(ctx, "GET /drops/{dropId}/me", info, () => {
        const { dropId } = info.params;
        if (!db().drops[dropId]) return unknownDrop();
        return info.response(200).json(myDropState(db(), dropId));
      }),
    ),
  } satisfies Record<keyof typeof OPERATIONS, HttpHandler>;
}
