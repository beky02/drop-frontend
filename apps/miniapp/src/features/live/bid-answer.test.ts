import { ApiError, type ErrorCode, type Schemas } from "@drop/api";
import { OPERATIONS } from "@drop/api/mocks";
import { describe, expect, it } from "vitest";
import { bidAnswerOf, lateSeconds, type BidAnswer } from "./bid-answer";

const coded = (code: ErrorCode, status: number, extras: Record<string, unknown> = {}) =>
  new ApiError({ code, status, ...extras } as ConstructorParameters<typeof ApiError>[0]);
const refused = (error: unknown, unanswered = false) =>
  bidAnswerOf({ ok: false, error, unanswered });

const accepted: Schemas["BidAccepted"] = {
  bidId: "c0000000-0000-4000-8000-000000000001",
  seq: 3413,
  bidNumber: 5,
  feeSantim: 1000,
  paidWith: "BALANCE",
  acceptedAt: "2026-11-23T17:36:40.000Z",
  deadlineAt: "2026-11-23T17:37:40.000Z",
  balanceAfterSantim: 7500,
};

/** design-spec §6 for the bid's every 409 (F06b plan B12). */
const EXPECTED_409: Record<string, BidAnswer["kind"]> = {
  NOT_LIVE: "failed",
  TOO_LATE: "tooLate",
  ALREADY_LEADING: "failed",
  NOT_REGISTERED: "failed",
  NO_BIDS_LEFT: "failed",
  FEE_CHANGED: "feeChanged",
  EXCLUDED: "excluded",
  ON_BREAK: "onBreak",
  INSUFFICIENT_FUNDS: "failed",
  LIMIT_REACHED_DAILY: "failed",
  LIMIT_REACHED_MONTHLY: "failed",
  FLAG_OFF: "flagOff",
};

describe("bidAnswerOf (F06b plan B4, B12)", () => {
  it("a 201: placed, with the bid's number, fee, seq and whether a token paid it", () => {
    expect(bidAnswerOf({ ok: true, accepted })).toEqual({
      kind: "placed",
      bidNumber: 5,
      feeSantim: 1000,
      free: false,
      seq: 3413,
    });
    expect(
      bidAnswerOf({ ok: true, accepted: { ...accepted, paidWith: "FREE_TOKEN" } }),
    ).toMatchObject({ kind: "placed", free: true });
  });

  it("every 409 code of the contract has its answer (AC 4)", () => {
    const codes = OPERATIONS["POST /drops/{dropId}/bids"].errors[409];
    // A code the contract adds fails here until it is mapped.
    expect([...codes].sort()).toEqual(Object.keys(EXPECTED_409).sort());
    for (const code of codes) {
      expect(refused(coded(code, 409)).kind, code).toBe(EXPECTED_409[code]);
    }
  });

  it("TOO_LATE carries lateByMs when the server sent it (AC 2), ON_BREAK its breakUntil", () => {
    expect(refused(coded("TOO_LATE", 409, { lateByMs: 400 }))).toEqual({
      kind: "tooLate",
      lateByMs: 400,
    });
    expect(refused(coded("TOO_LATE", 409))).toEqual({ kind: "tooLate", lateByMs: null });
    expect(refused(coded("ON_BREAK", 409, { breakUntil: "2026-11-24T17:00:00Z" }))).toEqual({
      kind: "onBreak",
      breakUntil: "2026-11-24T17:00:00Z",
    });
    expect(refused(coded("ON_BREAK", 409))).toEqual({ kind: "onBreak", breakUntil: null });
  });

  it("no answer, or one without a contract code: the bid may have gone (B4)", () => {
    expect(refused(new ApiError({ code: "NETWORK" }), true).kind).toBe("unknown");
    expect(refused(new ApiError({ code: "UNKNOWN", status: 504 }), true).kind).toBe("unknown");
    expect(refused(new TypeError("boom")).kind).toBe("unknown");
  });

  it("a refusal before anything left, or a definitive one: not placed, never charged", () => {
    // Refused inside the client (late resend guard, the identity's check) with nothing sent before.
    expect(refused(new ApiError({ code: "UNKNOWN" })).kind).toBe("failed");
    // The contract's busy 503 and a 429: nothing was changed or stored.
    expect(refused(new ApiError({ code: "UNKNOWN", status: 503, retryAfterS: 30 })).kind).toBe(
      "failed",
    );
    expect(refused(coded("RATE_LIMITED", 429, { retryAfterS: 60 })).kind).toBe("failed");
    for (const [code, status] of [
      ["FORBIDDEN", 403],
      ["NOT_FOUND", 404],
      ["VALIDATION", 422],
      ["UNAUTHENTICATED", 401],
    ] as const) {
      expect(refused(coded(code, status)).kind, code).toBe("failed");
    }
  });

  it("after a send that got no answer, only a stored decision says what happened (B4)", () => {
    // Not stored, or checked before the replay: they say nothing about the first send.
    for (const error of [
      coded("FORBIDDEN", 403),
      coded("NOT_FOUND", 404),
      coded("VALIDATION", 422),
      coded("UNAUTHENTICATED", 401),
      coded("RATE_LIMITED", 429, { retryAfterS: 60 }),
      coded("FLAG_OFF", 409),
      new ApiError({ code: "UNKNOWN", status: 503, retryAfterS: 30 }),
      new ApiError({ code: "UNKNOWN" }),
    ]) {
      expect(refused(error, true).kind, error.message).toBe("unknown");
    }
    // A 409 is the key's first decision: final, never charged.
    expect(refused(coded("TOO_LATE", 409, { lateByMs: 900 }), true)).toEqual({
      kind: "tooLate",
      lateByMs: 900,
    });
    expect(refused(coded("FEE_CHANGED", 409), true).kind).toBe("feeChanged");
  });

  it("CONSENT_REQUIRED is the app's (A1): nothing for the room to show — unless an earlier send got no answer", () => {
    expect(refused(coded("CONSENT_REQUIRED", 403)).kind).toBe("quiet");
    expect(refused(coded("CONSENT_REQUIRED", 403), true).kind).toBe("unknown");
  });
});

describe("lateSeconds (B10)", () => {
  it("one decimal, rounded up, at least 0.1", () => {
    expect(lateSeconds(400)).toBe(0.4);
    expect(lateSeconds(1250)).toBe(1.3);
    expect(lateSeconds(1210)).toBe(1.3); // up, not to the nearest
    expect(lateSeconds(2000)).toBe(2);
    expect(lateSeconds(1)).toBe(0.1);
    expect(lateSeconds(0)).toBe(0.1);
  });
});
