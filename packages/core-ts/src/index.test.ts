import { describe, expect, it } from "vitest";
import * as core from "./index";

describe("@drop/core-ts", () => {
  it("exports the domain functions and nothing internal", () => {
    expect(Object.keys(core).sort()).toEqual([
      "LADDER_RULES",
      "agoParts",
      "countdownParts",
      "cumulativeSpend",
      "elapsedMs",
      "feeFor",
      "formatCountdown",
      "formatEtb",
      "limitCheck",
      "maskMsisdn",
      "maskOwnMsisdn",
      "maxSpend",
      "newDeadline",
      "nextFee",
      "nextPhaseAt",
      "normalizeMsisdn",
      "phaseIndex",
      "remainingMs",
      "resetSeconds",
      "serverNowMs",
      "toEthiopian",
      "validateLadder",
    ]);
  });
});
