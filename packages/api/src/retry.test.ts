import { describe, expect, it } from "vitest";
import { ANSWER_CODES, ApiError, toProblem, type ApiProblem } from "./problem";
import { isOutcomeUnknown, shouldRetryMutation, shouldRetryQuery } from "./retry";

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
    for (const code of ANSWER_CODES) {
      expect(shouldRetryQuery(0, error({ code, status: 409 } as ApiProblem)), code).toBe(false);
    }
    expect(shouldRetryQuery(0, error({ code: "UNKNOWN", status: 404 }))).toBe(false);
  });

  it("never retries an error that didn't come from the API (a bug, not a glitch)", () => {
    expect(shouldRetryQuery(0, new TypeError("x is undefined"))).toBe(false);
    // A failure inside the client (getToken threw, an unreadable body) has no status: not retried.
    expect(shouldRetryQuery(0, error({ code: "UNKNOWN" }))).toBe(false);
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

describe("isOutcomeUnknown", () => {
  it("is true without a definitive answer: keep the key, Try again re-sends the same action", () => {
    expect(isOutcomeUnknown(network)).toBe(true);
    expect(isOutcomeUnknown(error({ code: "UNKNOWN", status: 504 }))).toBe(true);
    expect(isOutcomeUnknown(error({ code: "UNKNOWN" }))).toBe(true);
    expect(isOutcomeUnknown(new Error("not from the API"))).toBe(true);
  });

  it("is false for a coded answer: the action ended, the next tap is a new action", () => {
    for (const code of ANSWER_CODES) {
      expect(isOutcomeUnknown(error({ code, status: 409 } as ApiProblem)), code).toBe(false);
    }
  });
});

describe("INTERNAL (contract 0.1.1: an unhandled server error, 500)", () => {
  // The server may have committed before it failed: never a definitive "no" (CLAUDE.md rule 5).
  const internal = new ApiError(
    toProblem(
      { code: "INTERNAL", status: 500, title: "Internal error" },
      new Response(null, { status: 500 }),
    ),
  );

  it("keeps the action's key: the outcome is unknown", () => {
    expect(isOutcomeUnknown(internal)).toBe(true);
  });

  it("is retried as a query (a 5xx) but never automatically as a charge", () => {
    expect(shouldRetryQuery(0, internal)).toBe(true);
    expect(shouldRetryMutation(0, internal)).toBe(false);
  });
});
