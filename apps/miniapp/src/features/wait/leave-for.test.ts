// Where the waiting room sends the user once the drop isn't waiting any more (plan D3).
import type { DropEnd } from "@drop/live";
import { describe, expect, it } from "vitest";
import { waitLeaveFor } from "./leave-for";

const ID = "d0000000-0000-4000-8000-000000055000";
const end = (type: DropEnd["type"]) => ({ type }) as DropEnd;

describe("waitLeaveFor", () => {
  it("stays while the drop is scheduled (or unknown)", () => {
    expect(waitLeaveFor({ status: "SCHEDULED", end: null }, ID)).toBeNull();
    expect(waitLeaveFor({ status: null, end: null }, ID)).toBeNull();
    expect(waitLeaveFor({ status: "DRAFT", end: null }, ID)).toBeNull();
  });

  it("a started drop (LIVE, PAUSED) is the live room", () => {
    expect(waitLeaveFor({ status: "LIVE", end: null }, ID)).toBe(`/drop/live/?id=${ID}`);
    expect(waitLeaveFor({ status: "PAUSED", end: null }, ID)).toBe(`/drop/live/?id=${ID}`);
  });

  it("an ended or cancelled drop is its result; a postponed one its page", () => {
    for (const status of [
      "CLOSED",
      "AWARDED",
      "NO_WINNER",
      "FULFILLED",
      "FORFEITED",
      "CANCELLED",
    ] as const) {
      expect(waitLeaveFor({ status, end: null }, ID)).toBe(`/drop/result/?id=${ID}`);
    }
    expect(waitLeaveFor({ status: "POSTPONED", end: null }, ID)).toBe(`/drop/?id=${ID}`);
  });

  it("an end event decides before the status it may not have moved yet", () => {
    expect(waitLeaveFor({ status: "SCHEDULED", end: end("postponed") }, ID)).toBe(
      `/drop/?id=${ID}`,
    );
    expect(waitLeaveFor({ status: "SCHEDULED", end: end("cancelled") }, ID)).toBe(
      `/drop/result/?id=${ID}`,
    );
    expect(waitLeaveFor({ status: "LIVE", end: end("closed") }, ID)).toBe(`/drop/result/?id=${ID}`);
  });
});
