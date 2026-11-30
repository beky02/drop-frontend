import { describe, expect, it } from "vitest";
import { ANSWER_CODES, ApiError, toProblem, type ApiProblem } from "./problem";
import {
  RATE_LIMIT_MAX_WAIT_S,
  busyDelayMs,
  isOutcomeUnknown,
  keyedWriteResendDelayMs,
  resendAfterWait,
  resendKeyedWrite,
  rateLimitDelayMs,
  shouldRetryMutation,
  shouldRetryQuery,
  shouldRetryRateLimited,
} from "./retry";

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
    for (const code of ANSWER_CODES.filter((code) => code !== "RATE_LIMITED")) {
      expect(isOutcomeUnknown(error({ code, status: 409 } as ApiProblem)), code).toBe(false);
    }
  });

  it("is true after RATE_LIMITED: it says nothing about the action, so the key is kept (0.4.0; review M1)", () => {
    // A NETWORK failure (the server may have acted) resent once and answered 429: the next tap must resend the
    // original key, never a new one — a 429 stored nothing, so the same key is always safe.
    expect(isOutcomeUnknown(error({ code: "RATE_LIMITED", status: 429, retryAfterS: 30 }))).toBe(
      true,
    );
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

describe("RATE_LIMITED (contract 0.4.0: nothing was stored, resend after Retry-After)", () => {
  const limited = (retryAfterS?: number) =>
    error({ code: "RATE_LIMITED", status: 429, ...(retryAfterS ? { retryAfterS } : {}) });

  it("toProblem reads Retry-After (whole seconds, at least 1) onto RATE_LIMITED, and no other code (a busy 503: problem.test.ts)", () => {
    const answer = (retryAfter: string | null, code = "RATE_LIMITED") =>
      toProblem(
        { code, status: 429 },
        new Response(null, {
          status: 429,
          headers: retryAfter === null ? {} : { "Retry-After": retryAfter },
        }),
      );
    expect(answer("3")).toEqual({ code: "RATE_LIMITED", status: 429, retryAfterS: 3 });
    // An HTTP date, 0, a fraction or junk: no number (the policy then waits 1 s).
    for (const bad of [null, "0", "1.5", "-2", "soon", "Wed, 21 Oct 2026 07:28:00 GMT"]) {
      expect(answer(bad)).toEqual({ code: "RATE_LIMITED", status: 429 });
    }
    expect(answer("3", "VALIDATION")).toEqual({ code: "VALIDATION", status: 429 });
  });

  it("busyDelayMs: the busy 503's Retry-After only (F33), nothing for a 503 without one or any other error", () => {
    const busy = (retryAfterS?: number) =>
      error({
        code: "UNKNOWN",
        status: 503,
        rawCode: "INTERNAL",
        ...(retryAfterS ? { retryAfterS } : {}),
      });
    expect(busyDelayMs(busy(2))).toBe(2000);
    expect(busyDelayMs(busy(RATE_LIMIT_MAX_WAIT_S + 1))).toBeNull();
    expect(busyDelayMs(busy())).toBeNull();
    for (const other of [
      network,
      error({ code: "RATE_LIMITED", status: 429, retryAfterS: 2 }),
      new Error("bug"),
    ]) {
      expect(busyDelayMs(other)).toBeNull();
    }
  });

  it("resends once, after Retry-After (1 s when it isn't given), only when the wait is short", () => {
    expect(rateLimitDelayMs(limited(3))).toBe(3000);
    expect(rateLimitDelayMs(limited())).toBe(1000);
    expect(rateLimitDelayMs(limited(RATE_LIMIT_MAX_WAIT_S))).toBe(RATE_LIMIT_MAX_WAIT_S * 1000);
    expect(rateLimitDelayMs(limited(RATE_LIMIT_MAX_WAIT_S + 1))).toBeNull();
    expect(shouldRetryRateLimited(0, limited(2))).toBe(true);
    expect(shouldRetryRateLimited(1, limited(2))).toBe(false);
    expect(shouldRetryRateLimited(0, limited(RATE_LIMIT_MAX_WAIT_S + 1))).toBe(false);
    for (const other of [network, error({ code: "VALIDATION", status: 422 }), new Error("bug")]) {
      expect(rateLimitDelayMs(other)).toBeNull();
      expect(shouldRetryRateLimited(0, other)).toBe(false);
    }
  });
});

// F41: one resend rule for the keyed writes (join, limits/break, support, preferences, the rename, the claim): the
// same variables, so the same Idempotency-Key, once; never for verify and sign-up (0.13.25's own rule).
describe("resendKeyedWrite / keyedWriteResendDelayMs (F41)", () => {
  const busy = (retryAfterS?: number) =>
    error({
      code: "UNKNOWN",
      status: 503,
      rawCode: "INTERNAL",
      ...(retryAfterS ? { retryAfterS } : {}),
    });
  const limited = (retryAfterS?: number) =>
    error({ code: "RATE_LIMITED", status: 429, ...(retryAfterS ? { retryAfterS } : {}) });

  it("resends once after no answer, a short 429 or the busy 503, each after its wait", () => {
    for (const [answer, waitMs] of [
      [network, 0],
      [limited(3), 3000],
      [limited(), 1000],
      [busy(2), 2000],
    ] as const) {
      expect(resendKeyedWrite(0, answer)).toBe(true);
      expect(resendKeyedWrite(1, answer)).toBe(false); // bounded: one resend
      expect(keyedWriteResendDelayMs(0, answer)).toBe(waitMs);
    }
  });

  it("never resends a definitive answer, a gateway's 503 (no Retry-After), a long wait or a bug", () => {
    for (const answer of [
      error({ code: "INSUFFICIENT_FUNDS", status: 409 } as ApiProblem),
      error({ code: "VALIDATION", status: 422 } as ApiProblem),
      error({ code: "UNKNOWN", status: 503 }), // no contract body: it may have acted
      busy(), // no Retry-After
      busy(RATE_LIMIT_MAX_WAIT_S + 1),
      limited(RATE_LIMIT_MAX_WAIT_S + 1),
      error({ code: "UNKNOWN", status: 500, rawCode: "INTERNAL" }),
      new Error("bug"),
    ]) {
      expect(resendKeyedWrite(0, answer)).toBe(false);
    }
  });

  it("resendAfterWait: the 429 and busy 503 part only — a lost answer is the user's to resend", () => {
    expect(resendAfterWait(0, busy(2))).toBe(true);
    expect(resendAfterWait(0, limited(3))).toBe(true);
    expect(resendAfterWait(1, busy(2))).toBe(false);
    expect(resendAfterWait(0, network)).toBe(false);
    expect(resendKeyedWrite(0, network)).toBe(true);
  });
});
