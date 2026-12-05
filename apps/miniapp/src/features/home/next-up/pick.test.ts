// F80 AC1: Next up's pick — each type, the order, none when nothing matches, and the room's numbers over the row's.
import type { Schemas } from "@drop/api";
import { describe, expect, it } from "vitest";
import {
  WAITING_WINDOW_MS,
  joinedUpcoming,
  pickNextUp,
  startsWithin,
  type Followed,
  type NextUpInputs,
} from "./pick";

type Row = Schemas["MyDropRow"];
type Drop = Schemas["DropSummary"];

const row = (
  dropId: string,
  over: Omit<Partial<Row>, "mine"> & { mine?: Partial<Row["mine"]> } = {},
): Row => {
  const { mine, ...rest } = over;
  return {
    dropId,
    code: `DR-${dropId.toUpperCase()}`,
    status: "LIVE",
    postponedFromStartAt: null,
    startAt: "2026-12-05T17:00:00.000Z",
    deadlineAt: "2026-12-05T17:40:00.000Z",
    product: {
      name: `Drop ${dropId}`,
      image: "https://cdn.drop.test/p.png",
      imageSmall: null,
      category: "PHONE",
      referencePriceSantim: null,
    },
    mine: {
      bidsUsed: 4,
      maxBids: 10,
      spentSantim: 2800,
      maxSpendSantim: 16800,
      isLeader: false,
      nextFeeSantim: 1000,
      ...mine,
    },
    leaderHandle: "Meron_19",
    outcome: null,
    ...rest,
  } as Row;
};

const drop = (id: string, over: Partial<Drop> = {}): Drop =>
  ({
    id,
    code: "DR-3M8XA",
    status: "SCHEDULED",
    startAt: "2026-12-05T20:00:00.000Z",
    deadlineAt: null,
    postponedFromStartAt: null,
    entryFeeSantim: 1000,
    registeredCount: 120,
    isRegistered: false,
    joinOpen: true,
    product: { name: `Drop ${id}`, image: "https://cdn.drop.test/p.png" },
    ...over,
  }) as Drop;

const claim = (
  status: NonNullable<Schemas["Me"]["pendingClaim"]>["status"] = "UNCLAIMED",
): Schemas["Me"]["pendingClaim"] => ({
  dropId: "won",
  code: "DR-WON",
  productName: "Tecno Spark 30",
  status,
  claimDeadline: "2026-12-08T17:00:00.000Z",
});

const you = (over: Partial<NonNullable<Followed["you"]>> = {}): Followed => ({
  you: {
    isLeader: false,
    bidsUsed: 4,
    maxBids: 10,
    spentSantim: 2800,
    nextFeeSantim: 1000,
    ...over,
  },
  leaderHandle: "Meron_19",
  maxSpendSantim: 16800,
  done: false,
});

const inputs = (over: Partial<NextUpInputs> = {}): NextUpInputs => ({
  claim: null,
  rows: [],
  followed: {},
  live: [],
  upcoming: [],
  joinedPending: false,
  startingSoon: new Set(),
  ...over,
});

describe("Next up's pick (BACKEND §5, no starter)", () => {
  it("outbid first: a running drop with bids made, not leading, and a next fee — before a claim", () => {
    const pick = pickNextUp(
      inputs({ rows: [row("a")], claim: claim(), live: [drop("x", { status: "LIVE" })] }),
    );
    expect(pick).toMatchObject({ type: "outbid", row: { dropId: "a" }, feeSantim: 1000 });
  });

  it("outbid's fee is the room's you.nextFeeSantim while followed, not the row's", () => {
    const pick = pickNextUp(
      inputs({
        rows: [row("a", { mine: { nextFeeSantim: 500 } })],
        followed: { a: you({ nextFeeSantim: 2000 }) },
      }),
    );
    expect(pick).toMatchObject({ type: "outbid", feeSantim: 2000 });
  });

  it("claim comes before leading, and only while it waits on the winner", () => {
    const leading = row("a", { mine: { isLeader: true } });
    expect(pickNextUp(inputs({ rows: [leading], claim: claim() }))).toMatchObject({
      type: "claim",
      claim: { code: "DR-WON" },
    });
    expect(pickNextUp(inputs({ rows: [leading], claim: claim("UNREACHABLE") }))?.type).toBe(
      "claim",
    );
    // Waiting on DROP (the call, the delivery): nothing for the player to do.
    expect(pickNextUp(inputs({ rows: [leading], claim: claim("CALLING") }))?.type).toBe("leading");
  });

  it("leading: a running drop the player leads", () => {
    expect(pickNextUp(inputs({ rows: [row("a", { mine: { isLeader: true } })] }))).toMatchObject({
      type: "leading",
      row: { dropId: "a" },
    });
  });

  it("outbid ⇄ leading follows the room's you, not the row's read", () => {
    const rows = [row("a", { mine: { isLeader: true } })];
    expect(pickNextUp(inputs({ rows, followed: { a: you({ isLeader: false }) } }))?.type).toBe(
      "outbid",
    );
    const outbidRow = [row("a")];
    expect(
      pickNextUp(inputs({ rows: outbidRow, followed: { a: you({ isLeader: true }) } }))?.type,
    ).toBe("leading");
  });

  it("no outbid without bids made, without bids left, or once the drop is done", () => {
    expect(pickNextUp(inputs({ rows: [row("a", { mine: { bidsUsed: 0 } })] }))).toBeNull();
    expect(pickNextUp(inputs({ rows: [row("a", { mine: { nextFeeSantim: null } })] }))).toBeNull();
    expect(
      pickNextUp(inputs({ rows: [row("a")], followed: { a: { ...you(), done: true } } })),
    ).toBeNull();
    // A scheduled row is no live step.
    expect(pickNextUp(inputs({ rows: [row("a", { status: "SCHEDULED" })] }))).toBeNull();
  });

  it("a paused drop counts as running (no card flicker on a pause)", () => {
    expect(pickNextUp(inputs({ rows: [row("a", { status: "PAUSED" })] }))?.type).toBe("outbid");
  });

  it("leading comes before waiting (review S3)", () => {
    const joined = drop("soon", { isRegistered: true });
    expect(
      pickNextUp(
        inputs({
          rows: [row("a", { mine: { isLeader: true } })],
          upcoming: [joined],
          startingSoon: new Set(["soon"]),
        }),
      )?.type,
    ).toBe("leading");
  });

  it("waiting: a joined drop starting within 15 min, before a join", () => {
    const joined = drop("soon", { isRegistered: true });
    const open = drop("open", { status: "LIVE" });
    expect(
      pickNextUp(inputs({ live: [open], upcoming: [joined], startingSoon: new Set(["soon"]) })),
    ).toMatchObject({ type: "waiting", drop: { id: "soon" } });
    // Further off: the join instead.
    expect(pickNextUp(inputs({ live: [open], upcoming: [joined] }))?.type).toBe("join");
  });

  it("join: the next drop not joined, live first, then the soonest, priced from the drop", () => {
    const live = [
      drop("in", { status: "LIVE", isRegistered: true }),
      drop("hot", { status: "LIVE", entryFeeSantim: 1500, code: "DR-4H0TS" }),
    ];
    expect(pickNextUp(inputs({ live, upcoming: [drop("later")] }))).toMatchObject({
      type: "join",
      drop: { id: "hot" },
      feeSantim: 1500,
      live: true,
      href: "/drop/?code=DR-4H0TS&sheet=join",
    });
    expect(
      pickNextUp(inputs({ upcoming: [drop("joined", { isRegistered: true }), drop("next")] })),
    ).toMatchObject({ type: "join", drop: { id: "next" }, live: false });
    // A live drop whose join closed is skipped.
    expect(
      pickNextUp(inputs({ live: [drop("closed", { status: "LIVE", joinOpen: false })] })),
    ).toBeNull();
  });

  it("no waiting and no join while 'joined' is still unknown", () => {
    expect(pickNextUp(inputs({ upcoming: [drop("next")], joinedPending: true }))).toBeNull();
  });

  it("none when nothing matches", () => {
    expect(pickNextUp(inputs())).toBeNull();
    expect(pickNextUp(inputs({ upcoming: [drop("joined", { isRegistered: true })] }))).toBeNull();
  });
});

describe("the waiting window", () => {
  const start = Date.parse("2026-12-05T20:00:00.000Z");
  it("is 15 minutes on the server's clock, and holds at and past the start until the drop runs", () => {
    const d = drop("d");
    const fifteen = 15 * 60_000; // the spec's number (BACKEND §5 item 4), not the constant (review Q9)
    expect(WAITING_WINDOW_MS).toBe(fifteen);
    expect(startsWithin(d, start - fifteen - 1, 0)).toBe(false);
    expect(startsWithin(d, start - fifteen, 0)).toBe(true);
    expect(startsWithin(d, start + 5000, 0)).toBe(true);
    // The server's clock, not the phone's: a phone a minute slow is still within it once the server is.
    expect(startsWithin(d, start - fifteen - 60_000, 60_000)).toBe(true);
  });
  it("only joined, scheduled drops wait", () => {
    expect(
      joinedUpcoming([
        drop("a", { isRegistered: true }),
        drop("b"),
        drop("c", { isRegistered: true, status: "LIVE" }),
      ]).map((d) => d.id),
    ).toEqual(["a"]);
  });
});
