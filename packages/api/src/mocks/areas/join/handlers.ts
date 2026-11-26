import type { HttpHandler } from "msw";
import type { components } from "../../../schema";
import { PROBLEM_INIT, problemBody, serve } from "../../respond";
import { unknownDrop, type HandlerKit } from "../kit";
import { book } from "../wallet/store";
import type { OPERATIONS } from "./operations";
import { myDropState } from "./store";

type S = components["schemas"];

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
      serve(ctx, "POST /drops/{dropId}/registrations", info, () => {
        const { dropId } = info.params;
        const drop = db().drops[dropId];
        if (!drop) return unknownDrop();
        const reject = (
          code: "JOIN_CLOSED" | "INSUFFICIENT_FUNDS",
          extras: Parameters<typeof problemBody>[2] = {},
        ) => info.response(409).json(problemBody(409, code, extras), PROBLEM_INIT);
        // drop-backend's order, for what the mock models: an existing registration first (0.13.0), then closed, then
        // the money. Its FLAG_OFF, EXCLUDED and ON_BREAK checks (between closed and the existing registration) come from
        // scenarios here, not from state. Open (0.13.0, B20, ADR-019): SCHEDULED from registrationOpensAt (also past
        // startAt until the engine starts it), and LIVE before its deadline; closed while PAUSED, cancelled or over.
        // Already joined with another key: 200 ALREADY_JOINED with the original registration and today's balance
        // — a screen refetches the wallet rather than trusting either balanceAfterSantim. 0.13.0: it answers before
        // every 409, closed included (a joined user's repeat on a PAUSED or ended drop is still 200).
        if (db().myDrops[dropId]) return info.response(200).json(joinResult(dropId));
        const t = now().getTime();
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
        const fee = drop.entryFeeSantim;
        const { balanceSantim } = db().wallet;
        if (balanceSantim < fee) {
          return reject("INSUFFICIENT_FUNDS", { shortfallSantim: fee - balanceSantim });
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
