// One typed MSW handler per user-facing operation (openapi-msw over the generated `paths`): the path, its
// params, query and body, and every `response(status).json(body)` are checked against the contract at compile
// time; contract.test.ts checks the answers again at runtime. The mock plays the server, but is not the engine:
// it decides only what a contract field or description implies (plan.md, decision 6); limits, breaks, late
// bids and flags come from scenarios.
import type { HttpHandler } from "msw";
import { createOpenApiHttp } from "openapi-msw";
import type { components, paths } from "../schema";
import type { UserOperation } from "./operations";
import {
  PROBLEM_INIT,
  isSignedIn,
  problemBody,
  problemResponse,
  serve,
  type MockContext,
} from "./respond";
import { book, deadlineAfterBid, ledgerEntry, mockUuid, myDropState, type MockDb } from "./store";
import { consentRequiredOf } from "./fixtures";
import { publicBid } from "./chain";

type S = components["schemas"];

const SEC = 1000;
const HOUR = 3600 * SEC;
const DAY = 24 * HOUR;
const BREAKS = { "24h": DAY, "7d": 7 * DAY, "30d": 30 * DAY } as const;

/** Which statuses each Home tab shows (`GET /drops`; 0.5.0: POSTPONED is final, so it is listed with the results). */
const TABS: Record<"live" | "upcoming" | "results", readonly S["DropStatus"][]> = {
  live: ["LIVE", "PAUSED"],
  upcoming: ["SCHEDULED"],
  results: ["CLOSED", "AWARDED", "NO_WINNER", "FULFILLED", "FORFEITED", "CANCELLED", "POSTPONED"],
};

/** The claim statuses in which the winner can still send a contact phone (0.11.0; UNCLAIMED is the first one). */
const PHONE_CHANGEABLE: ReadonlySet<S["Claim"]["status"]> = new Set([
  "UNCLAIMED",
  "DETAILS_CONFIRMED",
  "CALLING",
  "CALLBACK_REQUESTED",
  "UNREACHABLE",
] as const);

/** An unknown drop id: 404 NOT_FOUND (declared on most drop routes since 0.3.0; contract request 007 for the rest). */
const unknownDrop = () => problemResponse(404, "NOT_FOUND");

/**
 * Money in a request must be what the contract says: integer santim, at least `minimum`. Anything else (ETB sent
 * as santim, a float from `19.99 * 100`) is refused before it moves money with 422 VALIDATION, as the backend
 * refuses a malformed body (0.2.0 conventions).
 */
const badAmount = (value: unknown, minimum: number, maximum = Number.MAX_SAFE_INTEGER) =>
  value !== undefined &&
  !(Number.isSafeInteger(value) && (value as number) >= minimum && (value as number) <= maximum)
    ? problemResponse(422, "VALIDATION", {
        detail:
          maximum === Number.MAX_SAFE_INTEGER
            ? `Amounts are integer santim, at least ${minimum}.`
            : `Amounts are integer santim, ${minimum} to ${maximum}.`,
      })
    : null;

const PREFERENCE_FIELDS = [
  "locale",
  "showMaskedPhone",
  "remindersEnabled",
  "smsReminders",
  "newDropAlerts",
] as const;

function summary(db: MockDb, drop: S["DropDetail"], signedIn: boolean): S["DropSummary"] {
  return {
    id: drop.id,
    status: drop.status,
    startAt: drop.startAt,
    registrationOpensAt: drop.registrationOpensAt,
    deadlineAt: drop.deadlineAt ?? null,
    product: { name: drop.product.name, image: drop.product.image },
    entryFeeSantim: drop.entryFeeSantim,
    registeredCount: drop.registeredCount,
    bidCount: drop.bidCount ?? 0,
    winnerHandle: drop.winnerHandle ?? null,
    // "Only when the request carried a valid bearer token" (contract; an expired one is a 401 before this).
    ...(signedIn ? { isRegistered: Boolean(db.myDrops[drop.id]) } : {}),
  };
}

const endedAt = (db: MockDb, drop: S["DropDetail"]) =>
  Date.parse(db.results[drop.id]?.closedAt ?? drop.deadlineAt ?? drop.startAt);

/** Today's date in Addis Ababa (UTC+3, no daylight saving) for an instant. */
async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

const addisDate = (iso: string) => new Date(Date.parse(iso) + 3 * HOUR).toISOString().slice(0, 10);

export function createHandlers(ctx: MockContext): Record<UserOperation, HttpHandler> {
  const http = createOpenApiHttp<paths>({ baseUrl: ctx.baseUrl });
  const db = () => ctx.db();
  const now = () => ctx.now();
  const at = (offsetMs: number) => new Date(now().getTime() + offsetMs).toISOString();
  /**
   * The signed-in winner's claim, else undefined (0.11.0: everyone else gets 403 FORBIDDEN, also for a drop without
   * an award or an unknown id, so the answer never says which).
   */
  const winnersClaim = (request: Request, dropId: string) =>
    isSignedIn(request) ? db().claims[dropId] : undefined;
  const pastDeadline = (claim: S["Claim"]) => now().getTime() >= Date.parse(claim.claimDeadline);

  const session = (): S["Session"] => {
    const n = ++db().counters.session;
    return {
      accessToken: `mock-access-${n}`,
      refreshToken: `mock-refresh-${n}`,
      expiresIn: 900,
      consentRequired: consentRequiredOf(db().me),
    };
  };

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

  const pendingTopups = () =>
    Object.values(db().topups)
      .filter(({ order }) => order.status === "PENDING")
      .reduce((total, { order }) => total + order.amountSantim, 0);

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
    "POST /auth/telebirr": http.post("/auth/telebirr", (info) =>
      serve(ctx, "POST /auth/telebirr", info, () => info.response(200).json(session())),
    ),

    // Rotation with reuse detection (drop-backend B04 AC 5): only a refresh token this mock issued works, once. Reusing
    // one means it was stolen, so every refresh and access token issued so far stops working.
    "POST /auth/refresh": http.post("/auth/refresh", (info) =>
      serve(ctx, "POST /auth/refresh", info, async () => {
        const { refreshToken } = await info.request.json();
        const { auth, counters } = db();
        const issued = /^mock-refresh-(\d+)$/.exec(refreshToken);
        if (!issued || Number(issued[1]) < 1 || Number(issued[1]) > counters.session) {
          return info
            .response(401)
            .json(
              problemBody(401, "UNAUTHENTICATED", { detail: "Unknown refresh token." }),
              PROBLEM_INIT,
            );
        }
        if (auth.usedRefreshTokens.includes(refreshToken)) {
          for (let n = 1; n <= counters.session; n += 1) {
            if (!auth.usedRefreshTokens.includes(`mock-refresh-${n}`)) {
              auth.usedRefreshTokens.push(`mock-refresh-${n}`);
            }
          }
          auth.accessTokensValidFrom = counters.session + 1;
          return info
            .response(401)
            .json(
              problemBody(401, "UNAUTHENTICATED", { detail: "Refresh token reused: signed out." }),
              PROBLEM_INIT,
            );
        }
        auth.usedRefreshTokens.push(refreshToken);
        return info.response(200).json(session());
      }),
    ),

    "GET /me": http.get("/me", (info) =>
      // consentRequired is derived as served, so a test that sets consentVersion directly still sees it right.
      serve(ctx, "GET /me", info, () =>
        info.response(200).json({ ...db().me, consentRequired: consentRequiredOf(db().me) }),
      ),
    ),

    "POST /me/consent": http.post("/me/consent", (info) =>
      serve(ctx, "POST /me/consent", info, async () => {
        const { version } = await info.request.json();
        // 0.2.0: only the current rules can be accepted.
        if (version !== db().me.currentConsentVersion) {
          return problemResponse(422, "VALIDATION", {
            detail: `version must be the current rules version (${db().me.currentConsentVersion}).`,
          });
        }
        db().me.consentVersion = version;
        db().me.consentRequired = false;
        ctx.onUserChange?.();
        return info.response(204).empty();
      }),
    ),

    "PATCH /me/preferences": http.patch("/me/preferences", (info) =>
      serve(ctx, "PATCH /me/preferences", info, async () => {
        const body = await info.request.json();
        // Only the contract's fields: an extra key in the body is not a preference.
        for (const field of PREFERENCE_FIELDS) {
          if (body[field] !== undefined)
            Object.assign(db().me.preferences, { [field]: body[field] });
        }
        ctx.onUserChange?.();
        return info.response(200).json(db().me.preferences);
      }),
    ),

    // The contract's rule: lowering a limit applies now, raising one only after 24 h.
    "PUT /me/limits": http.put("/me/limits", (info) =>
      serve(ctx, "PUT /me/limits", info, async () => {
        const body = await info.request.json();
        // The body is exact: at least one limit and nothing else (minProperties 1, additionalProperties false).
        const fields = Object.keys(body ?? {});
        if (
          fields.length === 0 ||
          fields.some((field) => field !== "dailyLimitSantim" && field !== "monthlyLimitSantim")
        ) {
          return problemResponse(422, "VALIDATION", {
            detail: "Send dailyLimitSantim, monthlyLimitSantim or both, and nothing else.",
          });
        }
        // The maximums are the defaults (ETB 300 a day, ETB 2,000 a month): the schema's `maximum`s.
        const invalid =
          badAmount(body.dailyLimitSantim, 0, 30_000) ??
          badAmount(body.monthlyLimitSantim, 0, 200_000);
        if (invalid) return invalid;
        const limits = db().me.limits;
        const change = (
          value: number | undefined,
          current: "dailyLimitSantim" | "monthlyLimitSantim",
        ) => {
          if (value === undefined) return;
          const pending =
            current === "dailyLimitSantim"
              ? "pendingDailyLimitSantim"
              : "pendingMonthlyLimitSantim";
          if (value <= limits[current]) {
            limits[current] = value;
            limits[pending] = null;
          } else {
            // A raise at or below the one already pending keeps its time; any other raise restarts the wait,
            // which both limits share.
            const keepsTime = limits[pending] != null && value <= limits[pending];
            limits[pending] = value;
            if (!keepsTime) limits.pendingEffectiveAt = at(DAY);
          }
        };
        change(body.dailyLimitSantim, "dailyLimitSantim");
        change(body.monthlyLimitSantim, "monthlyLimitSantim");
        if (limits.pendingDailyLimitSantim == null && limits.pendingMonthlyLimitSantim == null) {
          limits.pendingEffectiveAt = null;
        }
        return info.response(200).json(limits);
      }),
    ),

    "POST /me/break": http.post("/me/break", (info) =>
      serve(ctx, "POST /me/break", info, async () => {
        const { duration } = await info.request.json();
        let until: string;
        if (duration === "6m") {
          const date = now();
          date.setUTCMonth(date.getUTCMonth() + 6);
          until = date.toISOString();
        } else {
          until = at(BREAKS[duration]);
        }
        // A break never shortens an existing one: `breakUntil` is the later of the two.
        const current = db().me.breakUntil;
        if (current && Date.parse(current) > Date.parse(until)) until = current;
        db().me.breakUntil = until;
        return info.response(200).json({ breakUntil: until });
      }),
    ),

    "GET /drops": http.get("/drops", (info) =>
      serve(ctx, "GET /drops", info, () => {
        const tab = info.query.get("status");
        if (!tab || !Object.hasOwn(TABS, tab)) {
          return problemResponse(422, "VALIDATION", {
            detail: "status must be live, upcoming or results.",
          });
        }
        const statuses: readonly string[] = TABS[tab];
        const drops = Object.values(db().drops).filter((drop) => statuses.includes(drop.status));
        drops.sort((a, b) =>
          tab === "results"
            ? endedAt(db(), b) - endedAt(db(), a)
            : Date.parse(a.startAt) - Date.parse(b.startAt),
        );
        const signedIn = isSignedIn(info.request);
        return info.response(200).json({
          items: drops.map((drop) => summary(db(), drop, signedIn)),
          nextCursor: null,
        });
      }),
    ),

    "GET /drops/{dropId}": http.get("/drops/{dropId}", (info) =>
      serve(ctx, "GET /drops/{dropId}", info, () => {
        const drop = db().drops[info.params.dropId];
        if (!drop) return info.response(404).json(problemBody(404, "NOT_FOUND"), PROBLEM_INIT);
        const signedIn = isSignedIn(info.request);
        return info.response(200).json({
          ...drop,
          ...(signedIn ? { isRegistered: Boolean(db().myDrops[drop.id]) } : {}),
        });
      }),
    ),

    "POST /drops/{dropId}/registrations": http.post("/drops/{dropId}/registrations", (info) =>
      serve(ctx, "POST /drops/{dropId}/registrations", info, () => {
        const { dropId } = info.params;
        const drop = db().drops[dropId];
        if (!drop) return unknownDrop();
        const reject = (
          code: "JOIN_CLOSED" | "INSUFFICIENT_FUNDS",
          extras: Parameters<typeof problemBody>[2] = {},
        ) => info.response(409).json(problemBody(409, code, extras), PROBLEM_INIT);
        // drop-backend's order, for what the mock models: closed first (open from registrationOpensAt to the start,
        // while SCHEDULED), then an existing registration, then the money. Its FLAG_OFF, EXCLUDED and ON_BREAK checks
        // (between closed and the existing registration) come from scenarios here, not from state.
        const t = now().getTime();
        if (drop.status !== "SCHEDULED" || t >= Date.parse(drop.registrationClosesAt)) {
          return reject("JOIN_CLOSED", { detail: "registration for this drop is closed" });
        }
        if (t < Date.parse(drop.registrationOpensAt)) {
          return reject("JOIN_CLOSED", {
            detail: `registration opens at ${drop.registrationOpensAt}`,
          });
        }
        // Already joined with another key: 200 ALREADY_JOINED with the original registration and today's balance
        // — a screen refetches the wallet rather than trusting either balanceAfterSantim.
        if (db().myDrops[dropId]) return info.response(200).json(joinResult(dropId));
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
        // A free token replaces the fee of whatever bid it is used on (PRD §4.2); none left → the balance pays.
        const free = body.useFreeToken && state.me.freeTokens > 0;
        if (!free && state.wallet.balanceSantim < fee) {
          return reject("INSUFFICIENT_FUNDS", fee - state.wallet.balanceSantim);
        }
        if (free) {
          state.me.freeTokens -= 1;
        } else {
          book(
            state,
            now(),
            "BID_DEBIT",
            -fee,
            { kind: "bid", n: bidNumber, product: drop.product.name },
            dropId,
          );
          mine.spentSantim += fee;
        }
        mine.bidsUsed = bidNumber;
        const feed = (state.bids[dropId] ??= []);
        const seq = (feed.at(-1)?.seq ?? drop.bidCount ?? 0) + 1;
        const acceptedAt = now().toISOString();
        feed.push(
          publicBid(feed, {
            seq,
            handle: state.me.handle,
            bidNumber,
            phoneMask: state.me.preferences.showMaskedPhone ? state.me.phoneMasked : null,
            acceptedAt,
          }),
        );
        drop.bidCount = seq;
        drop.deadlineAt = deadlineAfterBid(drop, now());
        state.leaders[dropId] = state.me.handle;
        return info.response(201).json({
          bidId: mockUuid("c", ++state.counters.bid),
          seq,
          bidNumber,
          feeSantim: fee,
          paidWith: free ? "FREE_TOKEN" : "BALANCE",
          acceptedAt,
          deadlineAt: drop.deadlineAt,
          balanceAfterSantim: state.wallet.balanceSantim,
        });
      }),
    ),

    "GET /drops/{dropId}/bids": http.get("/drops/{dropId}/bids", (info) =>
      serve(ctx, "GET /drops/{dropId}/bids", info, () => {
        const { dropId } = info.params;
        if (!db().drops[dropId]) return unknownDrop();
        const afterSeq = Number(info.query.get("afterSeq") ?? 0);
        const limit = Number(info.query.get("limit") ?? 100);
        const items = (db().bids[dropId] ?? []).filter((bid) => bid.seq > afterSeq).slice(0, limit);
        return info.response(200).json({ items });
      }),
    ),

    "GET /drops/{dropId}/result": http.get("/drops/{dropId}/result", (info) =>
      serve(ctx, "GET /drops/{dropId}/result", info, () => {
        const { dropId } = info.params;
        const drop = db().drops[dropId];
        if (!drop) return unknownDrop();
        // `mine` and `refundedSantim` are "for the caller": a request without a token is nobody's.
        const signedIn = isSignedIn(info.request);
        const result = db().results[dropId];
        if (result) {
          return info
            .response(200)
            .json(signedIn ? result : { ...result, refundedSantim: null, mine: null });
        }
        // Not over yet (0.12.0): no result to give.
        return problemResponse(409, "INVALID_STATE");
      }),
    ),

    "GET /drops/{dropId}/share": http.get("/drops/{dropId}/share", (info) =>
      serve(ctx, "GET /drops/{dropId}/share", info, () => {
        const drop = db().drops[info.params.dropId];
        if (!drop) return unknownDrop();
        // No share copy in the design: the product name only, which reads the same in every locale.
        return info.response(200).json({
          url: `https://drop.test/drop/?id=${drop.id}`,
          text: `${drop.product.name} · DROP`,
        });
      }),
    ),

    "GET /wallet": http.get("/wallet", (info) =>
      serve(ctx, "GET /wallet", info, () => info.response(200).json(wallet())),
    ),

    "GET /wallet/ledger": http.get("/wallet/ledger", (info) =>
      serve(ctx, "GET /wallet/ledger", info, () =>
        info.response(200).json({
          items: db().ledger.map((row) => ledgerEntry(row, db().me.preferences.locale)),
          nextCursor: null,
        }),
      ),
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

    "GET /awards/{dropId}": http.get("/awards/{dropId}", (info) =>
      serve(ctx, "GET /awards/{dropId}", info, () => {
        const claim = winnersClaim(info.request, info.params.dropId);
        if (!claim) return info.response(403).json(problemBody(403, "FORBIDDEN"), PROBLEM_INIT);
        return info.response(200).json(claim);
      }),
    ),

    "POST /awards/{dropId}/claim": http.post("/awards/{dropId}/claim", (info) =>
      serve(ctx, "POST /awards/{dropId}/claim", info, async () => {
        const claim = winnersClaim(info.request, info.params.dropId);
        if (!claim) return problemResponse(403, "FORBIDDEN");
        // 0.11.0: the body is exact, and the number an Ethiopian mobile one in ASCII digits.
        const body: unknown = await info.request.json().catch(() => null);
        const fields = body && typeof body === "object" ? Object.keys(body) : [];
        const { contactPhone } = (body ?? {}) as { contactPhone?: unknown };
        if (
          fields.length !== 1 ||
          typeof contactPhone !== "string" ||
          !/^\+251[79][0-9]{8}$/.test(contactPhone)
        )
          return problemResponse(422, "VALIDATION");
        if (pastDeadline(claim) || !PHONE_CHANGEABLE.has(claim.status))
          return problemResponse(409, "INVALID_STATE");
        claim.contactPhone = contactPhone;
        if (claim.status === "UNCLAIMED") claim.status = "DETAILS_CONFIRMED";
        // A number sent while UNREACHABLE, new or the same, also asks for a call.
        if (claim.status === "UNREACHABLE") claim.status = "CALLBACK_REQUESTED";
        return info.response(200).json(claim);
      }),
    ),

    "POST /awards/{dropId}/callback": http.post("/awards/{dropId}/callback", (info) =>
      serve(ctx, "POST /awards/{dropId}/callback", info, () => {
        const claim = winnersClaim(info.request, info.params.dropId);
        if (!claim) return problemResponse(403, "FORBIDDEN");
        // 0.11.0: from UNREACHABLE or CALLING; a call is already due while DETAILS_CONFIRMED or CALLBACK_REQUESTED.
        if (pastDeadline(claim)) return problemResponse(409, "INVALID_STATE");
        if (claim.status === "UNREACHABLE" || claim.status === "CALLING")
          claim.status = "CALLBACK_REQUESTED";
        else if (claim.status !== "DETAILS_CONFIRMED" && claim.status !== "CALLBACK_REQUESTED")
          return problemResponse(409, "INVALID_STATE");
        return info.response(200).json(claim);
      }),
    ),

    "POST /support/cases": http.post("/support/cases", (info) =>
      serve(ctx, "POST /support/cases", info, async () => {
        const state = db();
        const caseId = mockUuid("5", ++state.counters.case);
        state.supportCases.push({ caseId, body: await info.request.json() });
        return info.response(201).json({ caseId, createdAt: now().toISOString() });
      }),
    ),

    "POST /live/ticket": http.post("/live/ticket", (info) =>
      serve(ctx, "POST /live/ticket", info, () =>
        info.response(200).json({
          ticket: `mock-ticket-${++db().counters.ticket}`,
          url: ctx.liveUrl,
          expiresAt: at(60 * SEC),
        }),
      ),
    ),

    // Hashes are placeholders (`mock`), not a chain anyone can verify.
    "GET /public/drops/{dropId}/log.csv": http.get("/public/drops/{dropId}/log.csv", (info) =>
      serve(ctx, "GET /public/drops/{dropId}/log.csv", info, () => {
        const { dropId } = info.params;
        if (!db().drops[dropId]) return unknownDrop();
        // 0.12.0's columns; the genesis row stands for the bids before the mock's feed.
        const bids = db().bids[dropId] ?? [];
        const rows = bids.map(
          (bid) =>
            `${bid.seq},${bid.handle},${bid.bidNumber},${bid.acceptedAt},${bid.prevHash},${bid.hash}`,
        );
        // A drop that ended without bids has only its genesis, which is then its final hash (D4).
        const genesisHash = bids[0]?.prevHash ?? db().results[dropId]?.finalHash;
        const genesis = genesisHash ? [`0,,,,,${genesisHash}`] : [];
        const csv = ["seq,handle,bid_number,accepted_at,prev_hash,hash", ...genesis, ...rows];
        return info.response(200).text(csv.join("\r\n") + "\r\n", {
          headers: { "Content-Type": "text/csv; charset=utf-8" },
        });
      }),
    ),

    "GET /public/hash/daily/{date}": http.get("/public/hash/daily/{date}", (info) =>
      serve(ctx, "GET /public/hash/daily/{date}", info, async () => {
        const { date } = info.params;
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return problemResponse(422, "VALIDATION");
        // A day is published once it is over in Addis (the server waits until 00:05; the mock doesn't).
        if (date >= addisDate(now().toISOString())) return problemResponse(404, "NOT_FOUND");
        const drops = Object.values(db().results)
          .flatMap((result) =>
            result.finalHash &&
            result.closedAt &&
            result.status !== "POSTPONED" &&
            addisDate(result.closedAt) === date
              ? [
                  {
                    dropId: result.dropId,
                    finalHash: result.finalHash,
                    status: result.status,
                    endedAt: result.closedAt,
                  },
                ]
              : [],
          )
          .sort((a, b) => (a.finalHash < b.finalHash ? -1 : a.finalHash > b.finalHash ? 1 : 0));
        // The contract's rule, so the mock's root is the real one for its (placeholder) final hashes.
        const rootHash = await sha256Hex(drops.map((drop) => drop.finalHash).join("|"));
        return info.response(200).json({ date, rootHash, publishedAt: now().toISOString(), drops });
      }),
    ),
  };
}
