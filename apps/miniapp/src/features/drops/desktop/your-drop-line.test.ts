// F94 AC4: the desktop sidebar's Your drops — each row's state line from the server's `mine` alone (outbid, leading, in
// with no bids, upcoming) and which rows show (still to play, live first, then by start, three at most).
import type { Schemas } from "@drop/api";
import { describe, expect, it } from "vitest";
import { YOUR_ROWS, yourDropLine, yourDropRows } from "./your-drop-line";

type Row = Schemas["MyDropRow"];

let next = 0;
const row = (over: Omit<Partial<Row>, "mine"> & { mine?: Partial<Row["mine"]> } = {}): Row => {
  const { mine, ...rest } = over;
  next += 1;
  return {
    dropId: `00000000-0000-4000-8000-${String(next).padStart(12, "0")}`,
    code: "DR-3M8XA",
    status: "SCHEDULED",
    postponedFromStartAt: null,
    startAt: "2026-12-12T17:00:00.000Z",
    deadlineAt: null,
    product: {
      name: 'LG 55" Smart TV',
      image: "https://cdn.drop.test/products/lg-tv.png",
      imageSmall: null,
      category: "TV",
      referencePriceSantim: null,
    },
    mine: {
      bidsUsed: 0,
      maxBids: 10,
      spentSantim: 1000,
      maxSpendSantim: 16800,
      isLeader: false,
      nextFeeSantim: 200,
      ...mine,
    },
    leaderHandle: null,
    outcome: null,
    ...rest,
  };
};

const live = { status: "LIVE" as const, deadlineAt: "2026-12-08T18:00:00.000Z" };

describe("Your drops' state line (F94 AC4): the server's numbers only", () => {
  it("live, bids used, someone else leads: you were outbid (with or without a bid left)", () => {
    expect(yourDropLine(row({ ...live, mine: { bidsUsed: 3 }, leaderHandle: "Hana_08" }))).toBe(
      "outbid",
    );
    expect(
      yourDropLine(
        row({ ...live, mine: { bidsUsed: 10, nextFeeSantim: null }, leaderHandle: "Hana_08" }),
      ),
    ).toBe("outbid");
  });

  it("live and the leader: you're leading (paused too)", () => {
    const leading = { mine: { bidsUsed: 2, isLeader: true }, leaderHandle: "Selam_42" };
    expect(yourDropLine(row({ ...live, ...leading }))).toBe("lead");
    expect(yourDropLine(row({ ...live, status: "PAUSED", ...leading }))).toBe("lead");
  });

  it("live with no bid yet: you're in, whoever leads", () => {
    expect(yourDropLine(row({ ...live, leaderHandle: "Hana_08" }))).toBe("in");
    expect(yourDropLine(row({ ...live }))).toBe("in");
  });

  it("followed live, the room's `you` over the row's numbers (a stale leader never stays)", () => {
    const rowLeads = row({
      ...live,
      mine: { bidsUsed: 2, isLeader: true },
      leaderHandle: "Selam_42",
    });
    expect(yourDropLine(rowLeads, { isLeader: false, bidsUsed: 2, nextFeeSantim: 400 })).toBe(
      "outbid",
    );
    const rowIn = row({ ...live });
    expect(yourDropLine(rowIn, { isLeader: true, bidsUsed: 1, nextFeeSantim: 400 })).toBe("lead");
    expect(yourDropLine(rowIn, { isLeader: false, bidsUsed: 0, nextFeeSantim: 200 })).toBe("in");
    // An upcoming row has no room: its line is the day's, whatever `you` says.
    expect(yourDropLine(row(), { isLeader: true, bidsUsed: 1, nextFeeSantim: 400 })).toBe("soon");
  });

  it("upcoming: the day and time with you're in, whatever the numbers", () => {
    expect(yourDropLine(row())).toBe("soon");
    expect(yourDropLine(row({ status: "POSTPONED" }))).toBe("soon");
  });
});

describe("Your drops' rows (F94 scope 4)", () => {
  it("live first, then the soonest; ended rows out; three at most", () => {
    const later = row({ startAt: "2026-12-12T17:00:00.000Z" });
    const soon = row({ startAt: "2026-12-09T17:00:00.000Z" });
    const ended = row({ status: "AWARDED", startAt: "2026-12-08T10:00:00.000Z" });
    const running = row({ ...live, startAt: "2026-12-08T16:30:00.000Z" });
    const paused = row({ ...live, status: "PAUSED", startAt: "2026-12-08T16:00:00.000Z" });
    const rows = yourDropRows([later, soon, ended, running, paused]);
    expect(rows).toEqual([paused, running, soon]);
    expect(YOUR_ROWS).toBe(3);
  });

  it("a running drop goes before one due earlier that hasn't started yet", () => {
    const late = row({ startAt: "2026-12-08T16:00:00.000Z" });
    const running = row({ ...live, startAt: "2026-12-08T16:05:00.000Z" });
    expect(yourDropRows([late, running])).toEqual([running, late]);
  });

  it("none still to play: no rows", () => {
    expect(yourDropRows([row({ status: "CANCELLED" })])).toEqual([]);
    expect(yourDropRows([])).toEqual([]);
  });
});
