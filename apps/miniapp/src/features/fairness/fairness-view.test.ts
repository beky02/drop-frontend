import type { DailyRoot, Schemas } from "@drop/api";
import { describe, expect, it } from "vitest";
import { addisDay, dayOf, logState, rootState } from "./fairness-view";

const D2 = "d0000000-0000-4000-8000-0000000000d2";
const HASH = "a".repeat(64);

const result = (over: Partial<Schemas["DropResult"]> = {}): Schemas["DropResult"] => ({
  dropId: D2,
  status: "AWARDED",
  winnerHandle: "Abel_77",
  closedAt: "2026-11-18T09:11:00.000Z",
  totalBids: 412,
  finalHash: HASH,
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
  it("the day its clock ran out; none for a cancelled drop, whose cancel time no read gives (D6)", () => {
    expect(dayOf(result())).toBe("2026-11-18");
    expect(dayOf(result({ status: "CANCELLED", closedAt: null }))).toBeNull();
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
