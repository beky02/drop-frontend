// F28a AC2: only a registered player gets the room — the lobby (not paid) goes to the live join sheet while joining is
// open, else Detail; a scheduled drop to the waiting room; an ended or cancelled one to the result.
import { describe, expect, it } from "vitest";
import { roomExit, type RoomAccessInput } from "./room-access";

const drop = { id: "d0000000-0000-4000-8000-000000000001", code: "DR-7K2Q9" };
const base: RoomAccessInput = { status: "LIVE", end: null, notJoined: false, joinOpen: true, drop };

describe("roomExit (F28a AC2)", () => {
  it("a registered player in a live or paused drop: the room", () => {
    expect(roomExit(base)).toBeNull();
    expect(roomExit({ ...base, status: "PAUSED" })).toBeNull();
  });

  it("the lobby (not paid) while joining is open: the live join sheet", () => {
    expect(roomExit({ ...base, notJoined: true })).toBe("/drop/?code=DR-7K2Q9&sheet=join");
  });

  it("the lobby with joining closed: Detail; joinOpen not known yet: wait", () => {
    expect(roomExit({ ...base, notJoined: true, joinOpen: false })).toBe("/drop/?code=DR-7K2Q9");
    expect(roomExit({ ...base, notJoined: true, joinOpen: null })).toBeNull();
  });

  it("a scheduled drop: the waiting room", () => {
    expect(roomExit({ ...base, status: "SCHEDULED" })).toBe("/drop/wait/?code=DR-7K2Q9");
  });

  it("over or cancelled, by status or by the end event: the result; an old POSTPONED drop: Detail", () => {
    for (const status of ["CLOSED", "AWARDED", "NO_WINNER", "CANCELLED"] as const) {
      expect(roomExit({ ...base, status })).toBe("/drop/result/?code=DR-7K2Q9");
    }
    expect(roomExit({ ...base, end: "closed" })).toBe("/drop/result/?code=DR-7K2Q9");
    expect(roomExit({ ...base, end: "cancelled" })).toBe("/drop/result/?code=DR-7K2Q9");
    expect(roomExit({ ...base, status: "POSTPONED" })).toBe("/drop/?code=DR-7K2Q9");
  });

  it("an ended drop wins over not being joined (the result is public)", () => {
    expect(roomExit({ ...base, status: "AWARDED", notJoined: true })).toBe(
      "/drop/result/?code=DR-7K2Q9",
    );
  });

  it("no status yet: wait for the server's word", () => {
    expect(roomExit({ ...base, status: null })).toBeNull();
  });

  it("a drop without a code: no way out yet, never a link by id (F41)", () => {
    expect(roomExit({ ...base, status: "SCHEDULED", drop: { id: drop.id } })).toBeNull();
  });
});
