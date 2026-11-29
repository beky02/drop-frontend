import { readFileSync } from "node:fs";
import { describe, expect, expectTypeOf, it } from "vitest";
import { parse } from "yaml";
import {
  ANSWER_CODES,
  ApiError,
  ERROR_CODES,
  toProblem,
  unwrap,
  type ApiProblem,
  type ErrorCode,
  type HandleRuleReason,
} from "./problem";

const contract = parse(
  readFileSync(new URL("../../../contracts/openapi.yaml", import.meta.url), "utf8"),
) as { components: { schemas: { ErrorCode: { enum: string[] } } } };

/** The HTTP status a code usually comes with; toProblem() takes the status from the response. */
const STATUS: Partial<Record<ErrorCode, number>> = {
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  VALIDATION: 422,
  RATE_LIMITED: 429,
};

const problemBody = (code: string, extra: Record<string, unknown> = {}) => ({
  type: `https://drop.et/problems/${code.toLowerCase()}`,
  title: `Title for ${code}`,
  status: STATUS[code as ErrorCode] ?? 409,
  code,
  ...extra,
});
const responseWith = (status: number, headers: Record<string, string> = {}) =>
  new Response(null, { status, headers });

describe("toProblem", () => {
  it("ERROR_CODES matches the contract's ErrorCode enum", () => {
    expect([...ERROR_CODES].sort()).toEqual([...contract.components.schemas.ErrorCode.enum].sort());
  });

  it("every contract code is an answer except INTERNAL", () => {
    expect(ERROR_CODES.filter((code) => !ANSWER_CODES.includes(code as never))).toEqual([
      "INTERNAL",
    ]);
  });

  it("INTERNAL (an unhandled 500) is not an answer: UNKNOWN, so the outcome stays unknown", () => {
    const problem = toProblem(problemBody("INTERNAL", { status: 500 }), responseWith(500));
    expect(problem).toEqual({ code: "UNKNOWN", status: 500, rawCode: "INTERNAL" });
  });

  it("a busy 503 INTERNAL carries Retry-After as retryAfterS (the global rule: nothing changed, retry after it); nothing else does", () => {
    const busy = (header: string | null) =>
      toProblem(
        problemBody("INTERNAL", { status: 503 }),
        new Response(null, {
          status: 503,
          headers: header === null ? {} : { "Retry-After": header },
        }),
      );
    expect(busy("5")).toEqual({
      code: "UNKNOWN",
      status: 503,
      rawCode: "INTERNAL",
      retryAfterS: 5,
    });
    // Whole seconds of at least 1 only, as the contract sends it; anything else is dropped.
    for (const header of [null, "0", "1.5", "Wed, 21 Oct 2026 07:28:00 GMT", "-3"]) {
      expect(busy(header)).toEqual({ code: "UNKNOWN", status: 503, rawCode: "INTERNAL" });
    }
    // Only a 503: a 500 (an unhandled error) or a proxy's 502 never says when to come back.
    const other = toProblem(
      problemBody("INTERNAL", { status: 500 }),
      new Response(null, { status: 500, headers: { "Retry-After": "5" } }),
    );
    expect(other).toEqual({ code: "UNKNOWN", status: 500, rawCode: "INTERNAL" });
    // Only the contract's busy answer (problem+json 503 INTERNAL, which "did not use the token"): a gateway's 503
    // without a problem body may have acted (the contract's global rules), and neither may a code we don't know.
    const gateway = toProblem(
      "<html>",
      new Response(null, { status: 503, headers: { "Retry-After": "7" } }),
    );
    expect(gateway).toEqual({ code: "UNKNOWN", status: 503 });
    const newer = toProblem(
      problemBody("MAINTENANCE", { status: 503 }),
      new Response(null, { status: 503, headers: { "Retry-After": "7" } }),
    );
    expect(newer).toEqual({ code: "UNKNOWN", status: 503, rawCode: "MAINTENANCE" });
  });

  it.each([...ANSWER_CODES])("maps the contract error code %s", (code) => {
    const status = STATUS[code] ?? 409;
    const problem = toProblem(problemBody(code, { detail: "More words" }), responseWith(status));
    expect(problem).toMatchObject({
      code,
      status,
      title: `Title for ${code}`,
      detail: "More words",
    });
  });

  it("INSUFFICIENT_FUNDS carries shortfallSantim", () => {
    const problem = toProblem(
      problemBody("INSUFFICIENT_FUNDS", { shortfallSantim: 400 }),
      responseWith(409),
    );
    expect(problem).toEqual({
      code: "INSUFFICIENT_FUNDS",
      status: 409,
      title: "Title for INSUFFICIENT_FUNDS",
      shortfallSantim: 400,
    });
  });

  it("TOO_LATE carries lateByMs", () => {
    const problem = toProblem(problemBody("TOO_LATE", { lateByMs: 400 }), responseWith(409));
    expect(problem).toMatchObject({ code: "TOO_LATE", lateByMs: 400 });
  });

  it("ON_BREAK carries breakUntil", () => {
    const problem = toProblem(
      problemBody("ON_BREAK", { breakUntil: "2026-11-20T09:00:00.000Z" }),
      responseWith(409),
    );
    expect(problem).toMatchObject({ code: "ON_BREAK", breakUntil: "2026-11-20T09:00:00.000Z" });
  });

  it("HANDLE_CHANGE_TOO_SOON carries nextChangeAt; HANDLE_INVALID its reason, only one of the handle rule's (F30c)", () => {
    const soon = toProblem(
      problemBody("HANDLE_CHANGE_TOO_SOON", { nextChangeAt: "2026-12-28T17:41:00.000Z" }),
      responseWith(409),
    );
    expect(soon).toMatchObject({
      code: "HANDLE_CHANGE_TOO_SOON",
      nextChangeAt: "2026-12-28T17:41:00.000Z",
    });
    for (const reason of [
      "TOO_SHORT",
      "TOO_LONG",
      "BAD_CHARACTERS",
      "MIXED_SCRIPTS",
      "NOT_ALLOWED",
    ] as const) {
      expect(toProblem(problemBody("HANDLE_INVALID", { reason }), responseWith(422))).toMatchObject(
        { code: "HANDLE_INVALID", reason },
      );
    }
    // Another code's reason (LADDER_INVALID's, a phone's) or a malformed date is dropped: the screen's line without it.
    for (const reason of ["PHONE_INVALID", "FEE_ABOVE_50", "too short", 3]) {
      expect(
        toProblem(problemBody("HANDLE_INVALID", { reason }), responseWith(422)),
        String(reason),
      ).not.toHaveProperty("reason");
    }
    expect(
      toProblem(problemBody("HANDLE_CHANGE_TOO_SOON", { nextChangeAt: "soon" }), responseWith(409)),
    ).not.toHaveProperty("nextChangeAt");
    expect(
      toProblem(problemBody("HANDLE_TAKEN", { reason: "TOO_SHORT" }), responseWith(409)),
    ).not.toHaveProperty("reason");
  });

  it("VALIDATION carries PHONE_INVALID only (F33's A2); any other reason is dropped", () => {
    expect(
      toProblem(problemBody("VALIDATION", { reason: "PHONE_INVALID" }), responseWith(422)),
    ).toMatchObject({
      code: "VALIDATION",
      reason: "PHONE_INVALID",
    });
    for (const reason of ["TOO_SHORT", "phone", 3]) {
      expect(
        toProblem(problemBody("VALIDATION", { reason }), responseWith(422)),
        String(reason),
      ).not.toHaveProperty("reason");
    }
  });

  it("INVALID_CODE carries triesLeft (0 included); OTP_LOCKED its lockedUntil and Retry-After (F33)", () => {
    for (const triesLeft of [2, 1, 0]) {
      expect(
        toProblem(problemBody("INVALID_CODE", { triesLeft }), responseWith(400)),
      ).toMatchObject({
        code: "INVALID_CODE",
        triesLeft,
      });
    }
    const locked = toProblem(
      problemBody("OTP_LOCKED", { lockedUntil: "2026-11-29T10:10:00Z" }),
      responseWith(429, { "Retry-After": "600" }),
    );
    expect(locked).toMatchObject({
      code: "OTP_LOCKED",
      lockedUntil: "2026-11-29T10:10:00Z",
      retryAfterS: 600,
    });
    for (const triesLeft of [-1, 1.5, "2"]) {
      expect(
        toProblem(problemBody("INVALID_CODE", { triesLeft }), responseWith(400)),
        String(triesLeft),
      ).not.toHaveProperty("triesLeft");
    }
    expect(
      toProblem(problemBody("OTP_LOCKED", { lockedUntil: "in ten minutes" }), responseWith(429)),
    ).not.toHaveProperty("lockedUntil");
    expect(
      toProblem(problemBody("CODE_EXPIRED", { triesLeft: 2 }), responseWith(400)),
    ).not.toHaveProperty("triesLeft");
  });

  it("keeps each extra field only on the code the contract defines it for", () => {
    const extras = { shortfallSantim: 400, lateByMs: 400, breakUntil: "2026-11-20T09:00:00.000Z" };
    expect(toProblem(problemBody("EXCLUDED", extras), responseWith(409))).toEqual({
      code: "EXCLUDED",
      status: 409,
      title: "Title for EXCLUDED",
    });
    expect(toProblem(problemBody("TOO_LATE", extras), responseWith(409))).not.toHaveProperty(
      "shortfallSantim",
    );

    type Of<C extends ApiProblem["code"]> = Extract<ApiProblem, { code: C }>;
    expectTypeOf<Of<"INSUFFICIENT_FUNDS">["shortfallSantim"]>().toEqualTypeOf<number | undefined>();
    expectTypeOf<Of<"TOO_LATE">["lateByMs"]>().toEqualTypeOf<number | undefined>();
    expectTypeOf<Of<"ON_BREAK">["breakUntil"]>().toEqualTypeOf<string | undefined>();
    expectTypeOf<Of<"HANDLE_CHANGE_TOO_SOON">["nextChangeAt"]>().toEqualTypeOf<
      string | undefined
    >();
    expectTypeOf<Of<"HANDLE_INVALID">["reason"]>().toEqualTypeOf<HandleRuleReason | undefined>();
    expectTypeOf<Of<"TOO_LATE">>().not.toHaveProperty("shortfallSantim");
    expectTypeOf<Of<"EXCLUDED">>().not.toHaveProperty("breakUntil");
    expectTypeOf<Of<"NETWORK">>().not.toHaveProperty("status");
  });

  it("drops a malformed amount (santim and ms are non-negative integers)", () => {
    for (const bad of [12.5, -1, "400", Number.NaN, 2 ** 53]) {
      const funds = toProblem(
        problemBody("INSUFFICIENT_FUNDS", { shortfallSantim: bad }),
        responseWith(409),
      );
      expect(funds, String(bad)).toMatchObject({ code: "INSUFFICIENT_FUNDS" });
      expect((funds as { shortfallSantim?: unknown }).shortfallSantim, String(bad)).toBeUndefined();
      const late = toProblem(problemBody("TOO_LATE", { lateByMs: bad }), responseWith(409));
      expect((late as { lateByMs?: unknown }).lateByMs, String(bad)).toBeUndefined();
    }
    // Only RFC 3339 date-times (the contract's format): other strings parse differently per WebView engine.
    for (const bad of ["next week", "2026-11-20 09:00:00", "2026-11-20", "1763628000000"]) {
      const onBreak = toProblem(problemBody("ON_BREAK", { breakUntil: bad }), responseWith(409));
      expect((onBreak as { breakUntil?: unknown }).breakUntil, bad).toBeUndefined();
    }
    for (const good of ["2026-11-20T09:00:00Z", "2026-11-20T12:00:00.000+03:00"]) {
      const onBreak = toProblem(problemBody("ON_BREAK", { breakUntil: good }), responseWith(409));
      expect((onBreak as { breakUntil?: unknown }).breakUntil, good).toBe(good);
    }
  });

  it("takes the status from the HTTP response, not from the body", () => {
    expect(toProblem(problemBody("NOT_FOUND", { status: 200 }), responseWith(404))).toMatchObject({
      code: "NOT_FOUND",
      status: 404,
    });
  });

  it("NETWORK comes only from the client's fetch; any other thrown value → UNKNOWN", () => {
    // The client's fetch wraps its own failures (client.test.ts › "a fetch failure is NETWORK").
    expect(toProblem(new ApiError({ code: "NETWORK" }))).toEqual({ code: "NETWORK" });
    // Thrown inside the client (getToken, a body parse, our own code): not the network, not a glitch.
    expect(toProblem(new TypeError("x is undefined"))).toEqual({ code: "UNKNOWN" });
    expect(toProblem(new SyntaxError("Unexpected token <"))).toEqual({ code: "UNKNOWN" });
  });

  it("a body that isn't a problem → UNKNOWN with the status", () => {
    expect(toProblem("<html>Bad gateway</html>", responseWith(502))).toEqual({
      code: "UNKNOWN",
      status: 502,
    });
    expect(toProblem({ message: "no code here" }, responseWith(500))).toEqual({
      code: "UNKNOWN",
      status: 500,
    });
    expect(toProblem(undefined, responseWith(503))).toEqual({ code: "UNKNOWN", status: 503 });
  });

  it("a code the contract doesn't have → UNKNOWN with rawCode", () => {
    expect(toProblem(problemBody("BRAND_NEW_CODE"), responseWith(409))).toEqual({
      code: "UNKNOWN",
      status: 409,
      rawCode: "BRAND_NEW_CODE",
    });
  });

  it("returns the problem an ApiError already carries", () => {
    const problem: ApiProblem = { code: "JOIN_CLOSED", status: 409 };
    expect(toProblem(new ApiError(problem))).toBe(problem);
  });
});

describe("unwrap", () => {
  it("returns data on 2xx", async () => {
    const data = { ok: true };
    await expect(unwrap(Promise.resolve({ data, response: responseWith(200) }))).resolves.toBe(
      data,
    );
  });

  it("throws an ApiError with the problem otherwise", async () => {
    const error = problemBody("JOIN_CLOSED");
    const thrown = await unwrap(Promise.resolve({ error, response: responseWith(409) })).catch(
      (e: unknown) => e,
    );
    expect(thrown).toBeInstanceOf(ApiError);
    expect((thrown as ApiError).problem).toMatchObject({ code: "JOIN_CLOSED", status: 409 });
    expect((thrown as ApiError).message).toBe("JOIN_CLOSED (409)");
  });

  it("passes on the client's NETWORK ApiError unchanged", async () => {
    const network = new ApiError({ code: "NETWORK" });
    await expect(unwrap(Promise.reject(network))).rejects.toBe(network);
  });

  it("turns any other rejection into an UNKNOWN ApiError that keeps the cause", async () => {
    const cause = new SyntaxError("Unexpected token <");
    const thrown = (await unwrap(Promise.reject(cause)).catch((e: unknown) => e)) as ApiError;
    expect(thrown).toBeInstanceOf(ApiError);
    expect(thrown.problem).toEqual({ code: "UNKNOWN" });
    expect(thrown.cause).toBe(cause);
  });
});
