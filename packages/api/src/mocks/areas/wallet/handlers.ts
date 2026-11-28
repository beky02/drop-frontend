import type { HttpHandler } from "msw";
import type { components } from "../../../schema";
import { PROBLEM_INIT, problemBody, problemResponse, serve } from "../../respond";
import { badAmount, mockUuid, type HandlerKit } from "../kit";
import type { OPERATIONS } from "./operations";
import { normalizeDropCode } from "../../../queries/drops";
import { book, ledgerEntry } from "./store";

type S = components["schemas"];

/** The contract's page (50) and the mock's cursor: the next page's offset. */
export const LEDGER_PAGE = 50;
const LEDGER_CURSOR = /^o([1-9][0-9]{0,5})$/;
const LEDGER_GROUPS = new Set(["TOPUP", "ENTRY", "BID", "REFUND", "OTHER"]);

export function createHandlers({ ctx, http, db, now, at }: HandlerKit) {
  const pendingTopups = () =>
    Object.values(db().topups)
      .filter(({ order }) => order.status === "PENDING")
      .reduce((total, { order }) => total + order.amountSantim, 0);

  const wallet = (): S["Wallet"] => {
    const { me, wallet } = db();
    return {
      balanceSantim: wallet.balanceSantim,
      balanceCapSantim: wallet.balanceCapSantim,
      freeTokens: me.freeTokens,
      todaySpentSantim: me.limits.todaySpentSantim,
      dailyLimitSantim: me.limits.dailyLimitSantim,
      waitingTopupSantim: wallet.waitingTopupSantim,
      // 0.8.0: the cap minus the balance, the waiting payments and the open orders, never below 0.
      topupRoomSantim: Math.max(
        0,
        wallet.balanceCapSantim -
          wallet.balanceSantim -
          wallet.waitingTopupSantim -
          pendingTopups(),
      ),
    };
  };

  return {
    "GET /wallet": http.get("/wallet", (info) =>
      serve(ctx, "GET /wallet", info, () => info.response(200).json(wallet())),
    ),

    "GET /wallet/ledger": http.get("/wallet/ledger", (info) =>
      serve(ctx, "GET /wallet/ledger", info, () => {
        // B24 (F34a): `group` keeps one group; `q` a reference prefix (ignoring case) or a whole drop code's entries;
        // 50 a page from an opaque cursor, the filters passed with it. A bad `q`, `group` or cursor is 422.
        const query = new URL(info.request.url).searchParams;
        const group = query.get("group");
        const q = query.get("q");
        const cursor = query.get("cursor");
        const page = cursor === null ? null : LEDGER_CURSOR.exec(cursor);
        if (
          (group !== null && !LEDGER_GROUPS.has(group)) ||
          (q !== null && !/^[A-Za-z0-9-]{1,32}$/.test(q)) ||
          (cursor !== null && !page)
        )
          return problemResponse(422, "VALIDATION");
        const code = q === null ? null : normalizeDropCode(q);
        const rows = db()
          .ledger.map((row) => ledgerEntry(row, db().me.preferences.locale))
          .filter((entry) => group === null || entry.group === group)
          .filter(
            (entry) =>
              q === null ||
              entry.reference.toUpperCase().startsWith(q.toUpperCase()) ||
              (code !== null && entry.dropCode === code),
          );
        const offset = page ? Number(page[1]) : 0;
        const next = offset + LEDGER_PAGE;
        return info.response(200).json({
          items: rows.slice(offset, next),
          nextCursor: next < rows.length ? `o${next}` : null,
        });
      }),
    ),

    "POST /wallet/topups": http.post("/wallet/topups", (info) =>
      serve(ctx, "POST /wallet/topups", info, async () => {
        const { amountSantim } = await info.request.json();
        const invalid = badAmount(amountSantim, 100, 100_000);
        if (invalid) return invalid;
        const state = db();
        // The room counts open orders: two ETB 500 orders from ETB 85 would pass the ETB 1,000 cap once both are paid.
        if (amountSantim > wallet().topupRoomSantim) {
          return info.response(409).json(problemBody(409, "BALANCE_CAP"), PROBLEM_INIT);
        }
        const id = mockUuid("f", ++state.counters.order);
        const order: S["TopupOrder"] = {
          id,
          amountSantim,
          status: "PENDING",
          payableUntil: at(15 * 60_000),
          telebirrPayload: null,
          balanceAfterSantim: null,
          notCreditedReason: null,
        };
        state.topups[id] = { order, polls: 0 };
        // Opaque to the app (string values, 0.9.0): F02's telebirr bridge mock passes it back.
        return info.response(201).json({
          ...order,
          telebirrPayload: { mock: "true", orderId: id, amountSantim: String(amountSantim) },
        });
      }),
    ),

    "GET /wallet/topups/{orderId}": http.get("/wallet/topups/{orderId}", (info) =>
      serve(ctx, "GET /wallet/topups/{orderId}", info, () => {
        const state = db();
        const topup = state.topups[info.params.orderId];
        if (!topup) return problemResponse(404, "NOT_FOUND");
        topup.polls += 1;
        const { order } = topup;
        if (order.status === "PENDING" && topup.polls > state.topupPendingPolls) {
          order.status = state.topupOutcome;
          if (order.status === "PAID") {
            book(state, now(), "TOPUP_CREDIT", order.amountSantim, { kind: "topup" });
            order.balanceAfterSantim = state.wallet.balanceSantim;
          }
        }
        return info.response(200).json(order);
      }),
    ),
  } satisfies Record<keyof typeof OPERATIONS, HttpHandler>;
}
