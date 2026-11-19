import { readFileSync } from "node:fs";
import { describe, expect, expectTypeOf, it } from "vitest";
import { parse } from "yaml";
import {
  ApiError,
  ERROR_CODES,
  toProblem,
  unwrap,
  type ApiProblem,
  type ErrorCode,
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
const responseWith = (status: number) => new Response(null, { status });

describe("toProblem", () => {
  it("ERROR_CODES matches the contract's ErrorCode enum", () => {
    expect([...ERROR_CODES].sort()).toEqual([...contract.components.schemas.ErrorCode.enum].sort());
  });

  it.each([...ERROR_CODES])("maps the contract error code %s", (code) => {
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
      expect(funds, String(bad)).not.toHaveProperty("shortfallSantim", bad);
      const late = toProblem(problemBody("TOO_LATE", { lateByMs: bad }), responseWith(409));
      expect((late as { lateByMs?: unknown }).lateByMs, String(bad)).toBeUndefined();
    }
    const unparseable = toProblem(
      problemBody("ON_BREAK", { breakUntil: "next week" }),
      responseWith(409),
    );
    expect((unparseable as { breakUntil?: unknown }).breakUntil).toBeUndefined();
  });

  it("takes the status from the HTTP response, not from the body", () => {
    expect(toProblem(problemBody("NOT_FOUND", { status: 200 }), responseWith(404))).toMatchObject({
      code: "NOT_FOUND",
      status: 404,
    });
  });

  it("network failure (fetch threw) → NETWORK", () => {
    expect(toProblem(new TypeError("Failed to fetch"))).toEqual({ code: "NETWORK" });
    expect(toProblem(new DOMException("The operation timed out.", "TimeoutError"))).toEqual({
      code: "NETWORK",
    });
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

  it("turns a rejected request into a NETWORK ApiError", async () => {
    const thrown = await unwrap(Promise.reject(new TypeError("Failed to fetch"))).catch(
      (e: unknown) => e,
    );
    expect((thrown as ApiError).problem).toEqual({ code: "NETWORK" });
  });
});
