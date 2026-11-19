import { describe, expect, it } from "vitest";
import { ApiError, ERROR_CODES, type ApiProblem } from "./problem";
import { shouldRetryMutation, shouldRetryQuery } from "./retry";

const error = (problem: ApiProblem) => new ApiError(problem);
const network = error({ code: "NETWORK" });

describe("shouldRetryQuery", () => {
  it("retries a network failure or a 5xx at most twice", () => {
    for (const glitch of [network, error({ code: "UNKNOWN", status: 503 })]) {
      expect(shouldRetryQuery(0, glitch)).toBe(true);
      expect(shouldRetryQuery(1, glitch)).toBe(true);
      expect(shouldRetryQuery(2, glitch)).toBe(false);
    }
  });

  it("never retries a coded 4xx: it is the server's answer", () => {
    for (const code of ERROR_CODES) {
      expect(shouldRetryQuery(0, error({ code, status: 409 } as ApiProblem)), code).toBe(false);
    }
    expect(shouldRetryQuery(0, error({ code: "UNKNOWN", status: 404 }))).toBe(false);
  });

  it("never retries an error that didn't come from the API (a bug, not a glitch)", () => {
    expect(shouldRetryQuery(0, new TypeError("x is undefined"))).toBe(false);
  });
});

describe("shouldRetryMutation", () => {
  it("retries once, only on a network failure", () => {
    expect(shouldRetryMutation(0, network)).toBe(true);
    expect(shouldRetryMutation(1, network)).toBe(false);
    expect(shouldRetryMutation(0, error({ code: "UNKNOWN", status: 503 }))).toBe(false);
    expect(shouldRetryMutation(0, error({ code: "TOO_LATE", status: 409 }))).toBe(false);
    expect(shouldRetryMutation(0, new Error("bug"))).toBe(false);
  });
});
