import type { HttpHandler } from "msw";
import type { components } from "../../../schema";
import { bidClockMembers, publicBid } from "../../chain";
import { PROBLEM_INIT, isSignedIn, problemBody, problemResponse, serve } from "../../respond";
import { unknownDrop, type HandlerKit } from "../kit";
import { receiptIdOf } from "../join/store";
import { book } from "../wallet/store";
import type { OPERATIONS } from "./operations";
import { deadlineAfterBid } from "./store";

type S = components["schemas"];

export function createHandlers({ ctx, http, db, now }: HandlerKit) {
  return {
    "POST /drops/{dropId}/bids": http.post("/drops/{dropId}/bids", (info) =>
      serve(ctx, "POST /drops/{dropId}/bids", info, async () => {
        const { dropId } = info.params;
        const state = db();
        const drop = state.drops[dropId];
        if (!drop) return unknownDrop();
        const body = await info.request.json();
        const reject = (code: S["ErrorCode"], shortfallSantim?: number) =>
          info
            .response(409)
            .json(problemBody(409, code, shortfallSantim ? { shortfallSantim } : {}), PROBLEM_INIT);
        if (drop.status !== "LIVE") return reject("NOT_LIVE");
        const mine = state.myDrops[dropId];
        if (!mine) return reject("NOT_REGISTERED");
        if (state.leaders[dropId] === state.me.handle) return reject("ALREADY_LEADING");
        if (mine.bidsUsed >= drop.ladderSantim.length) return reject("NO_BIDS_LEFT");
        const bidNumber = mine.bidsUsed + 1;
        if (body.expectedBidNumber !== bidNumber) return reject("FEE_CHANGED");
        const fee = drop.ladderSantim[bidNumber - 1]!;
        // Paid bids only (ADR-F09): the balance pays every bid, whatever `useFreeToken` says. This models proposed
        // request 018 ahead of 0.12.0, which pays a usable token when asked; with the fixtures' 0 tokens both agree.
        // Check again at the sync that lands 018.
        if (state.wallet.balanceSantim < fee) {
          return reject("INSUFFICIENT_FUNDS", fee - state.wallet.balanceSantim);
        }
        book(
          state,
          now(),
          "BID_DEBIT",
          -fee,
          { kind: "bid", n: bidNumber, product: drop.product.name },
          dropId,
        );
        mine.spentSantim += fee;
        mine.bidsUsed = bidNumber;
        const feed = (state.bids[dropId] ??= []);
        const seq = (feed.at(-1)?.seq ?? drop.bidCount ?? 0) + 1;
        const acceptedAt = now().toISOString();
        // The deadline in force and the one this bid leaves: the row's clock (0.13.47).
        const deadlineBefore = drop.deadlineAt ? Date.parse(drop.deadlineAt) : null;
        const deadlineAt = deadlineAfterBid(drop, now());
        feed.push(
          publicBid(feed, {
            seq,
            handle: state.me.handle,
            bidNumber,
            phoneMask: state.me.preferences.showMaskedPhone ? state.me.phoneMasked : null,
            acceptedAt,
            ...bidClockMembers({
              deadlineBeforeMs: deadlineBefore,
              acceptedMs: now().getTime(),
              deadlineAfterMs: Date.parse(deadlineAt),
            }),
          }),
        );
        drop.bidCount = seq;
        drop.deadlineAt = deadlineAt;
        state.leaders[dropId] = state.me.handle;
        return info.response(201).json({
          bidId: receiptIdOf(dropId, seq), // the same receipt `GET /drops/{id}/me` lists (F51)
          seq,
          bidNumber,
          feeSantim: fee,
          paidWith: "BALANCE",
          acceptedAt,
          deadlineAt: drop.deadlineAt,
          balanceAfterSantim: state.wallet.balanceSantim,
        });
      }),
    ),

    "GET /drops/{dropId}/bids": http.get("/drops/{dropId}/bids", (info) =>
      serve(ctx, "GET /drops/{dropId}/bids", info, () => {
        const page = readPage(info.query);
        if ("invalid" in page) return page.invalid;
        const { dropId } = info.params;
        const drop = db().drops[dropId];
        if (!drop) return unknownDrop();
        // 0.13.0 (B21, ADR-019 §4): while LIVE or PAUSED the log is for the drop's players only; public before and after.
        if (drop.status === "LIVE" || drop.status === "PAUSED") {
          if (!isSignedIn(info.request)) return problemResponse(401, "UNAUTHENTICATED");
          if (!db().myDrops[dropId]) return problemResponse(403, "NOT_REGISTERED");
        }
        const feed = db().bids[dropId] ?? [];
        const items =
          page.order === "desc"
            ? feed
                .filter((bid) => page.beforeSeq === undefined || bid.seq < page.beforeSeq)
                .slice(-page.limit)
                .reverse()
            : feed.filter((bid) => bid.seq > page.afterSeq).slice(0, page.limit);
        return info.response(200).json({ items });
      }),
    ),
  } satisfies Record<keyof typeof OPERATIONS, HttpHandler>;
}

type Page =
  | { order: "asc"; afterSeq: number; limit: number }
  | { order: "desc"; beforeSeq: number | undefined; limit: number }
  | { invalid: Response };

/**
 * The bid log's query (0.13.9, B19b): oldest first after `afterSeq` (default 0), or `order=desc` newest first before
 * `beforeSeq` (exclusive; none for the newest page). 422 VALIDATION, `errors[].loc` naming the parameter, for a value
 * out of range or not an integer, `afterSeq` with `order=desc` (even 0) and `beforeSeq` without it.
 */
function readPage(query: { get(name: string): string | null }): Page {
  const invalid = (parameter: string, msg: string): Page => ({
    invalid: problemResponse(422, "VALIDATION", {
      errors: [{ loc: ["query", parameter], msg, type: "value_error" }],
    }),
  });
  const integer = (name: string): number | undefined => {
    const raw = query.get(name);
    if (raw === null) return undefined;
    return /^-?\d+$/.test(raw) ? Number(raw) : Number.NaN;
  };
  const order = query.get("order") ?? "asc";
  if (order !== "asc" && order !== "desc") return invalid("order", "order is asc or desc");
  const afterSeq = integer("afterSeq");
  const beforeSeq = integer("beforeSeq");
  const limit = integer("limit") ?? 100;
  if (afterSeq !== undefined && !(afterSeq >= 0))
    return invalid("afterSeq", "afterSeq is 0 or more");
  if (order === "desc" && afterSeq !== undefined) {
    return invalid("afterSeq", "afterSeq is for order=asc");
  }
  if (beforeSeq !== undefined && order !== "desc") {
    return invalid("beforeSeq", "beforeSeq is for order=desc");
  }
  if (beforeSeq !== undefined && !(beforeSeq >= 1))
    return invalid("beforeSeq", "beforeSeq is 1 or more");
  if (!(limit >= 1 && limit <= 500)) return invalid("limit", "limit is 1 to 500");
  return order === "desc" ? { order, beforeSeq, limit } : { order, afterSeq: afterSeq ?? 0, limit };
}
