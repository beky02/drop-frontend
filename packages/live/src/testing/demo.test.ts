import { describe, expect, it } from "vitest";
import { createSchemaValidator } from "../validate";
import {
  DEMO_EVENTS,
  DEMO_HOT_S,
  DEMO_ROOMS,
  DEMO_USER,
  demoEvent,
  demoRoom,
  type DemoRoomName,
} from "./demo";

const DROP = "d0000000-0000-4000-8000-0000000a1700";
const NOW = Date.parse("2026-11-23T10:00:00Z");
const check = createSchemaValidator();

describe("F06e — the live room's demo states and events", () => {
  it.each(DEMO_ROOMS)("%s: contract messages for the drop, the sub's answer first", (name) => {
    const room = demoRoom(name, { dropId: DROP, nowMs: NOW });
    expect(room.messages.map(check).filter(Boolean)).toEqual([]);
    // The snapshot, or the lobby (0.13.0) for a user who hasn't joined.
    expect(room.messages[0]!.type).toBe(name === "lobby" ? "lobby" : "snapshot");
    expect(room.messages.every((message) => message.dropId === DROP)).toBe(true);
    expect(room.seq).toBe(room.messages[0]!.seq);
    // The snapshot's server time is now: the story continues from `startedAtMs`.
    expect(Date.parse(room.messages[0]!.serverTime)).toBe(NOW);
  });

  it("after: a room's seqs start above what the page was sent, and who bid stays the same", () => {
    const plain = demoRoom("not-yet", { dropId: DROP, nowMs: NOW });
    expect(demoRoom("not-yet", { dropId: DROP, nowMs: NOW, after: 200 })).toEqual(plain);
    const moved = demoRoom("not-yet", { dropId: DROP, nowMs: NOW, after: 312 });
    expect(moved.seq).toBe(313);
    expect(moved.messages.map((m) => m.seq)).toEqual([313, 313]);
    expect(moved.messages.map(check).filter(Boolean)).toEqual([]);
    const [snapshot] = moved.messages;
    const [before] = plain.messages;
    if (snapshot?.type !== "snapshot" || before?.type !== "snapshot")
      throw new Error("no snapshot");
    expect(snapshot.bidCount).toBe(313);
    expect(snapshot.recentBids.map((row) => row.seq)).toEqual(
      before.recentBids.map((row) => row.seq + 2),
    );
    expect(snapshot.recentBids.map((row) => row.handle)).toEqual(
      before.recentBids.map((row) => row.handle),
    );
    expect(snapshot.leaderHandle).toBe(before.leaderHandle);
    // Equal counts as seen: the same room again moves up by one.
    expect(demoRoom("not-yet", { dropId: DROP, nowMs: NOW, after: 311 }).seq).toBe(312);
  });

  it("the user holds no free bids in any room: every bid is paid (ADR-F09)", () => {
    const tokens = (name: DemoRoomName) =>
      demoRoom(name, { dropId: DROP, nowMs: NOW }).messages.flatMap((message) =>
        message.type === "you" ? [message.freeTokens] : [],
      );
    for (const name of DEMO_ROOMS) {
      // The lobby (0.13.0) has no `you`: the user isn't in the drop.
      expect(tokens(name), name).toEqual(name === "lobby" ? [] : [0]);
    }
  });

  it.each(DEMO_EVENTS)(
    "%s: contract messages at the room's seq (a bid is the next one)",
    (name) => {
      const room = demoRoom("outbid", { dropId: DROP, nowMs: NOW });
      const event = demoEvent(name, {
        dropId: DROP,
        nowMs: NOW + 5000,
        startedAtMs: room.startedAtMs,
        seq: room.seq,
      });
      if (name === "silence") return expect(event).toBe("silence");
      if (event === "silence") throw new Error("not silence");
      expect(event.map(check).filter(Boolean)).toEqual([]);
      const isBid = name === "bid" || name.startsWith("accepted");
      expect(event.map((message) => message.seq)).toEqual(
        event.map(() => (isBid ? room.seq + 1 : room.seq)),
      );
      // Time goes on from the room's start.
      expect(Date.parse(event[0]!.serverTime)).toBe(NOW + 5000);
    },
  );

  it("someone else bids in `bid`; the user in `accepted*`", () => {
    const at = { dropId: DROP, nowMs: NOW, seq: 311 };
    const bidderOf = (messages: ReturnType<typeof demoEvent>) =>
      messages !== "silence" && messages[0]!.type === "bid" ? messages[0]!.bid.handle : null;
    expect(bidderOf(demoEvent("bid", at))).toBe("Meron_19");
    expect(bidderOf(demoEvent("bid", { ...at, bidder: "Abel_77" }))).toBe("Abel_77");
    expect(bidderOf(demoEvent("accepted", at))).toBe(DEMO_USER);
    expect(bidderOf(demoEvent("accepted-first", at))).toBe(DEMO_USER);
  });

  it("the CLI's defaults send the seqs it sent before F06e (AC 3)", () => {
    const seqs = Object.fromEntries(
      DEMO_EVENTS.map((name) => {
        const event = demoEvent(name, { dropId: DROP, nowMs: NOW });
        return [name, event === "silence" ? event : event.map((m) => `${m.type} ${m.seq}`)];
      }),
    );
    expect(seqs).toEqual({
      bid: ["bid 313"],
      accepted: ["bid 312", "you 312"],
      "accepted-first": ["bid 312", "you 312"],
      phase: ["phase.soon 313"],
      silence: "silence",
      closed: ["closed 313"],
      cancelled: ["cancelled 313"],
    });
    // …in phase 3, 2,200 s in, as the CLI always assumed.
    const [bid] = demoEvent("bid", { dropId: DROP, nowMs: NOW });
    expect(bid).toMatchObject({ type: "bid", phaseIndex: 2 });
    expect(DEMO_HOT_S).toBe(2200);
  });
});
