// F26a AC3: a card's action per state, from the server's isRegistered / joinOpen / status, priced from the drop's
// own entryFeeSantim; links by code when the API sends one, else by id.
import { describe, expect, it } from "vitest";
import { cardAction, cardHref, detailHref } from "./drop-card-action";

const ID = "d0000000-0000-4000-8000-000000000001";
const base = { id: ID, code: "DR-7K2Q9", entryFeeSantim: 1000 } as const;

describe("cardAction (F26a AC3)", () => {
  it.each([
    [
      "live, joined",
      { status: "LIVE", isRegistered: true, joinOpen: true },
      { kind: "enterLive", href: "/drop/live/?code=DR-7K2Q9" },
    ],
    [
      "live, not joined",
      { status: "LIVE", isRegistered: false, joinOpen: true },
      { kind: "joinLive", href: "/drop/?code=DR-7K2Q9&sheet=join", feeSantim: 1000 },
    ],
    [
      "upcoming, joined",
      { status: "SCHEDULED", isRegistered: true, joinOpen: true },
      { kind: "inSoon", href: "/drop/wait/?code=DR-7K2Q9" },
    ],
    [
      "upcoming, not joined",
      { status: "SCHEDULED", isRegistered: false, joinOpen: true },
      { kind: "join", href: "/drop/?code=DR-7K2Q9&sheet=join", feeSantim: 1000 },
    ],
    [
      "paused, joined",
      { status: "PAUSED", isRegistered: true, joinOpen: false },
      { kind: "enterLive", href: "/drop/live/?code=DR-7K2Q9" },
    ],
  ] as const)("%s", (_, state, action) => {
    expect(cardAction({ ...base, ...state })).toEqual(action);
  });

  it("not joined and joining closed (joinOpen false): no action; the card still opens the Detail", () => {
    expect(
      cardAction({ ...base, status: "PAUSED", isRegistered: false, joinOpen: false }),
    ).toBeNull();
    expect(
      cardAction({ ...base, status: "SCHEDULED", isRegistered: false, joinOpen: false }),
    ).toBeNull();
    expect(detailHref(base)).toBe("/drop/?code=DR-7K2Q9");
  });

  it("no joinOpen from the API (drop-backend before B20): upcoming open, running closed (review C5)", () => {
    // A server before 0.13.13 never sent joinOpen (the contract requires it now); the app still reads it so.
    type Drop = Parameters<typeof cardAction>[0];
    const beforeB20 = (drop: Omit<Drop, "joinOpen">) => drop as Drop;
    expect(cardAction(beforeB20({ ...base, status: "SCHEDULED" }))).toMatchObject({ kind: "join" });
    expect(cardAction(beforeB20({ ...base, status: "LIVE" }))).toBeNull();
    expect(cardAction({ ...base, status: "LIVE", joinOpen: true })).toMatchObject({
      kind: "joinLive",
    });
  });

  it.each(["LIVE", "SCHEDULED"] as const)(
    "the fee is the drop's own entryFeeSantim (%s)",
    (status) => {
      expect(
        cardAction({ ...base, entryFeeSantim: 2000, status, isRegistered: false, joinOpen: true }),
      ).toMatchObject({
        feeSantim: 2000,
      });
    },
  );

  it("no code from a server older than 0.13.7 (deploy order): the id link", () => {
    // From 0.13.7 the type says `code` is always sent; an older server's drop has none, and the fallback stays (F36).
    const older = { id: ID, entryFeeSantim: 1000, status: "SCHEDULED" } as Parameters<
      typeof cardAction
    >[0];
    expect(cardHref("/drop/live", older)).toBe(`/drop/live/?id=${ID}`);
    expect(cardAction(older)).toEqual({
      kind: "join",
      href: `/drop/?id=${ID}&sheet=join`,
      feeSantim: 1000,
    });
  });
});
