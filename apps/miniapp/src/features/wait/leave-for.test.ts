// Where the waiting room sends the user once the drop isn't waiting any more (F07a D3; F29b D2: a postpone without a new
// start goes to the result's refund; every link by the drop's code when it has one).
import { dropCode } from "@drop/api/mocks";
import type { DropEnd } from "@drop/live";
import { describe, expect, it } from "vitest";
import { waitLeaveFor } from "./leave-for";

const ID = "d0000000-0000-4000-8000-000000055000";
const DROP = { id: ID, code: "DR-4P7ZK" };
const BY_ID = { id: ID, code: null };
const end = (type: DropEnd["type"]) => ({ type }) as DropEnd;

describe("waitLeaveFor", () => {
  it("stays while the drop is scheduled (or unknown)", () => {
    expect(waitLeaveFor({ status: "SCHEDULED", end: null }, DROP)).toBeNull();
    expect(waitLeaveFor({ status: null, end: null }, DROP)).toBeNull();
    expect(waitLeaveFor({ status: "DRAFT", end: null }, DROP)).toBeNull();
  });

  it("a started drop (LIVE, PAUSED) is the live room", () => {
    expect(waitLeaveFor({ status: "LIVE", end: null }, DROP)).toBe("/drop/live/?code=DR-4P7ZK");
    expect(waitLeaveFor({ status: "PAUSED", end: null }, DROP)).toBe("/drop/live/?code=DR-4P7ZK");
  });

  it("an ended, cancelled or postponed drop is its result (the refund, F29a's POSTPONED view)", () => {
    for (const status of [
      "CLOSED",
      "AWARDED",
      "NO_WINNER",
      "FULFILLED",
      "FORFEITED",
      "CANCELLED",
    ] as const) {
      expect(waitLeaveFor({ status, end: null }, DROP)).toBe("/drop/result/?code=DR-4P7ZK");
    }
    expect(waitLeaveFor({ status: "POSTPONED", end: null }, DROP)).toBe(
      "/drop/result/?code=DR-4P7ZK",
    );
  });

  it("an end event decides before the status it may not have moved yet", () => {
    // The funding gate's postpone (no new start): the result, which shows the refund (the owner, 28 Nov 2026).
    expect(waitLeaveFor({ status: "SCHEDULED", end: end("postponed") }, DROP)).toBe(
      "/drop/result/?code=DR-4P7ZK",
    );
    expect(waitLeaveFor({ status: "SCHEDULED", end: end("cancelled") }, DROP)).toBe(
      "/drop/result/?code=DR-4P7ZK",
    );
    expect(waitLeaveFor({ status: "LIVE", end: end("closed") }, DROP)).toBe(
      "/drop/result/?code=DR-4P7ZK",
    );
  });

  it("a drop without a code goes nowhere yet, never by its id (F41)", () => {
    expect(waitLeaveFor({ status: "LIVE", end: null }, BY_ID)).toBeNull();
  });
});
