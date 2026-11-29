// What a failed report says (F34c; F10d): each answer its line; CONSENT_REQUIRED none (the app sends to A1).
import { ApiError } from "@drop/api";
import { describe, expect, it } from "vitest";
import { reportLine } from "./report-error";

describe("reportLine", () => {
  it("CONSENT_REQUIRED says nothing here: the app's rule sends the user to A1 (plan D3)", () => {
    expect(reportLine(new ApiError({ code: "CONSENT_REQUIRED", status: 403 } as never))).toBeNull();
  });
  it("the busy 503 (INTERNAL + Retry-After) is busy; an answer without a code or Retry-After is unknown", () => {
    expect(
      reportLine(
        new ApiError({
          code: "UNKNOWN",
          status: 503,
          rawCode: "INTERNAL",
          retryAfterS: 1,
        } as never),
      ),
    ).toEqual({ key: "eBusy" });
    expect(reportLine(new ApiError({ code: "UNKNOWN", status: 504 } as never))).toEqual({
      key: "eNoAnswer",
    });
    expect(reportLine(new ApiError({ code: "NETWORK" }))).toEqual({ key: "eNoAnswer" });
  });
  it("no error, no line", () => expect(reportLine(null)).toBeNull());
});
