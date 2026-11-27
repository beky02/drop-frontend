// F27a AC 3 (F27 AC 5, the logic): every answer a join can get → V2's view, and whether "nothing was charged" may be
// said; and, against the mock's order, an unacknowledged user with a low balance meets the tick first, then the low
// state.
import {
  ApiError,
  MOCK_BASE_URL,
  createApiClient,
  idempotencyHeader,
  newIdempotencyKey,
  unwrap,
} from "@drop/api";
import { FIXTURE_IDS } from "@drop/api/mocks";
import { setupMockServer } from "@drop/api/mocks/node";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { joinRefusal } from "./join-view";

const coded = (status: number, code: string, extras: Record<string, unknown> = {}) =>
  new ApiError({ status, code, ...extras } as never);

describe("joinRefusal (F27a)", () => {
  it.each([
    ["FLAG_OFF", { view: "refused", code: "FLAG_OFF" }],
    ["JOIN_CLOSED", { view: "closed" }],
    ["EXCLUDED", { view: "refused", code: "EXCLUDED" }],
    ["ENTRY_FEE_ACK_REQUIRED", { view: "tick" }],
    ["LIMIT_REACHED_DAILY", { view: "limit", which: "daily" }],
    ["LIMIT_REACHED_MONTHLY", { view: "limit", which: "monthly" }],
  ] as const)("409 %s → %o, and nothing was charged", (code, view) => {
    expect(joinRefusal(coded(409, code))).toEqual({ ...view, nothingCharged: true });
  });

  it("409 ON_BREAK carries its end; INSUFFICIENT_FUNDS its shortfall", () => {
    const until = "2026-12-01T10:00:00.000Z";
    expect(joinRefusal(coded(409, "ON_BREAK", { breakUntil: until }))).toEqual({
      view: "onBreak",
      breakUntil: until,
      nothingCharged: true,
    });
    expect(joinRefusal(coded(409, "INSUFFICIENT_FUNDS", { shortfallSantim: 450 }))).toEqual({
      view: "low",
      shortfallSantim: 450,
      nothingCharged: true,
    });
  });

  it("no answer, or one without a code, may have charged: never 'nothing was charged'", () => {
    expect(joinRefusal(new ApiError({ code: "NETWORK" }))).toEqual({
      view: "offline",
      nothingCharged: false,
    });
    expect(joinRefusal(new ApiError({ status: 502, code: "UNKNOWN" }))).toEqual({
      view: "unknown",
      nothingCharged: false,
    });
    expect(joinRefusal(new Error("a bug"))).toEqual({ view: "unknown", nothingCharged: false });
  });

  it("a 429 stored nothing; the busy 503 means another join of the user is under way, which may charge (review M3)", () => {
    const busy = new ApiError({ status: 503, code: "UNKNOWN", retryAfterS: 30 });
    expect(joinRefusal(busy)).toEqual({ view: "unknown", nothingCharged: false });
    const limited = new ApiError({ status: 429, code: "RATE_LIMITED", retryAfterS: 60 });
    expect(joinRefusal(limited)).toEqual({ view: "unknown", nothingCharged: true });
  });

  it("a 422 VALIDATION: the key may hold a stored answer (a different request with it), so never 'nothing charged' (review M1)", () => {
    expect(joinRefusal(coded(422, "VALIDATION"))).toEqual({
      view: "unknown",
      nothingCharged: false,
    });
  });

  it("an earlier send of the same tap may have charged: a refusal then never says nothing was charged", () => {
    expect(joinRefusal(coded(409, "INSUFFICIENT_FUNDS"), true).nothingCharged).toBe(false);
    expect(
      joinRefusal(new ApiError({ status: 429, code: "RATE_LIMITED", retryAfterS: 1 }), true)
        .nothingCharged,
    ).toBe(false);
  });

  it("a 401 or a 403 FORBIDDEN says nothing about an earlier attempt: unknown / refused, not 'nothing charged'", () => {
    expect(joinRefusal(coded(401, "UNAUTHENTICATED"))).toEqual({
      view: "unknown",
      nothingCharged: false,
    });
    expect(joinRefusal(coded(403, "CONSENT_REQUIRED"))).toEqual({
      view: "none",
      nothingCharged: false,
    });
    expect(joinRefusal(coded(404, "NOT_FOUND"))).toEqual({
      view: "refused",
      code: "NOT_FOUND",
      nothingCharged: true,
    });
  });
});

describe("the tick before the low state, in the mock's order (F27a)", () => {
  const mock = setupMockServer();
  beforeAll(() => mock.listen());
  afterEach(() => mock.reset());
  afterAll(() => mock.close());
  const api = createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => "mock-access-token" });
  const join = (acknowledge: boolean) =>
    unwrap(
      api.POST("/drops/{dropId}/registrations", {
        params: {
          path: { dropId: FIXTURE_IDS.lgTv },
          header: idempotencyHeader(newIdempotencyKey()),
        },
        ...(acknowledge ? { body: { acknowledgeNonRefundable: true as const } } : {}),
      }),
    ).catch((error: unknown) => joinRefusal(error));

  it("unacknowledged and low: the tick first; ticked, the low state", async () => {
    mock.db.me.entryFeeAcknowledged = false;
    mock.db.wallet.balanceSantim = 100;
    expect(await join(false)).toEqual({ view: "tick", nothingCharged: true });
    const fee = mock.db.drops[FIXTURE_IDS.lgTv]!.entryFeeSantim;
    expect(await join(true)).toEqual({
      view: "low",
      shortfallSantim: fee - 100,
      nothingCharged: true,
    });
  });
});
