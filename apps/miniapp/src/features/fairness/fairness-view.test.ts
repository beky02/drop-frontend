import type { DailyRoot, Schemas } from "@drop/api";
import { describe, expect, it } from "vitest";
import { addisDay, dayOf, logState, rootState } from "./fairness-view";

const D2 = "d0000000-0000-4000-8000-0000000000d2";
const HASH = "a".repeat(64);

const result = (over: Partial<Schemas["DropResult"]> = {}): Schemas["DropResult"] => ({
  dropId: D2,
  code: "DR-0AM02",
  status: "AWARDED",
  winnerHandle: "Abel_77",
  closedAt: "2026-11-18T09:11:00.000Z",
  endedAt: "2026-11-18T09:11:00.000Z",
  totalBids: 412,
  finalHash: HASH,
  winningBid: { seq: 412, handle: "Abel_77", acceptedAt: "2026-11-18T09:10:30.000Z" },
  bidderCount: 133,
  winnerBidsUsed: 6,
  winnerSpentSantim: 6300, // ETB 20 + the first six fees (2 + 3 + 5 + 8 + 10 + 15)
  winnerPhoneMask: null,
  cancelReason: null,
  refundedSantim: null,
  mine: null,
  ...over,
});

describe("addisDay: the Africa/Addis_Ababa day of a server time (UTC+3)", () => {
  it("20:59:59.999Z is still that day; 21:00:00.000Z is the next (drop-backend B11's boundary)", () => {
    expect(addisDay("2026-11-17T20:59:59.999Z")).toBe("2026-11-17");
    expect(addisDay("2026-11-17T21:00:00.000Z")).toBe("2026-11-18");
    expect(addisDay("2026-12-31T21:00:00.000Z")).toBe("2027-01-01");
  });
});

describe("dayOf: which day's root holds a drop", () => {
  it("the day it ended (0.13.9's endedAt): its close, or a cancel after its start (request 017)", () => {
    expect(dayOf(result())).toBe("2026-11-18");
    // Cancelled after its start at 21:30Z: no close, but its cancel is in the next Addis day's root.
    expect(
      dayOf(result({ status: "CANCELLED", closedAt: null, endedAt: "2026-11-18T21:30:00.000Z" })),
    ).toBe("2026-11-19");
  });

  it("none without endedAt: postponed, or cancelled before its start (no chain, no day)", () => {
    expect(dayOf(result({ status: "POSTPONED", closedAt: null, endedAt: null }))).toBeNull();
    expect(dayOf(result({ status: "CANCELLED", closedAt: null, endedAt: null }))).toBeNull();
  });

  it("a server older than 0.13.9 (no endedAt, deploy order): the close's day still", () => {
    const older = { ...result() } as Partial<Schemas["DropResult"]>;
    delete older.endedAt;
    expect(dayOf(older as Schemas["DropResult"])).toBe("2026-11-18");
  });
});

describe("rootState: is this drop in that day's published list", () => {
  const root = (drops: { dropId: string; finalHash: string }[]): DailyRoot => ({
    date: "2026-11-18",
    rootHash: "b".repeat(64),
    publishedAt: "2026-11-18T21:05:00.000Z",
    drops: drops.map((drop) => ({
      ...drop,
      status: "AWARDED",
      endedAt: "2026-11-18T09:11:00.000Z",
    })),
  });

  it("found only for the same dropId with the same final hash", () => {
    expect(rootState(root([{ dropId: D2, finalHash: HASH }]), result())).toBe("found");
    expect(rootState(root([{ dropId: D2, finalHash: "c".repeat(64) }]), result())).toBe("missing");
    expect(
      rootState(
        root([{ dropId: "d0000000-0000-4000-8000-0000000000d1", finalHash: HASH }]),
        result(),
      ),
    ).toBe("missing");
    expect(rootState(root([]), result())).toBe("missing");
  });
});

describe("logState: what the drop's log can show", () => {
  it("not over (no result yet), never started (no chain), or ended with its final hash", () => {
    expect(logState(null)).toBe("notOver");
    expect(logState(result({ status: "POSTPONED", finalHash: null, closedAt: null }))).toBe(
      "neverStarted",
    );
    expect(logState(result())).toBe("ended");
  });
});
