// The seq rules (AC 1) and what every event does to the drop's state.
import { describe, expect, it } from "vitest";
import {
  advancePhase,
  applyMessage,
  clearYou,
  emptyState,
  foldAhead,
  type DropMessage,
} from "./drop-state";
import { liveStory } from "./testing/samples";

const DROP = "6f1c2a7e-3b4d-4c5e-8f90-1a2b3c4d5e6f";
const OTHER = "0b9d4c6e-1a2b-4c3d-8e4f-5a6b7c8d9e0f";
const story = liveStory({ dropId: DROP, startedAtMs: Date.UTC(2026, 10, 19, 17, 0, 0) });

/** The state after the snapshot at bid 3412 (2,200 s in, phase 3). */
const live = () => applyMessage(emptyState(DROP), story.snapshot(3412, 2200)).state;
const apply = (...messages: DropMessage[]) =>
  messages.reduce((state, message) => applyMessage(state, message).state, live());

describe("seq rules", () => {
  it.each<[string, DropMessage, string]>([
    ["the next bid", story.bid(3413, 2210), "applied"],
    ["a bid already applied", story.bid(3412, 2200), "duplicate"],
    ["an older bid", story.bid(3400, 2100), "duplicate"],
    ["a bid after a missing one", story.bid(3414, 2210), "gap"],
    ["a non-bid event at the last seq", story.paused(3412, 2205), "applied"],
    // 0.5.0: never dedupe a lifecycle message on seq — one older than the last bid is out of order, so it disagrees with
    // what we hold: resubscribe, and the snapshot wins.
    ["a lifecycle message sent before the last bid", story.paused(3411, 2205), "gap"],
    ["a non-bid event after bids we missed", story.paused(3413, 2205), "gap"],
    ["registered, whatever its seq (0.4.0)", story.registered(1290, 2205), "applied"],
    ["you, ahead of the drop's seq (the private channel)", story.you(3413, 2210), "applied"],
    ["another drop's bid", { ...story.bid(3413, 2210), dropId: OTHER }, "ignored"],
  ])("%s → %s", (_name, message, outcome) => {
    expect(applyMessage(live(), message).outcome).toBe(outcome);
  });

  it("a bid on a drop held as not started is a gap: the started was missed (F07a review L1)", () => {
    // A `started` dropped while a `sub` waited, answered by a snapshot read just before the start: bids must not pile
    // onto SCHEDULED (the waiting room would show 0:00 for the whole drop). The snapshot decides.
    const scheduled = applyMessage(emptyState(DROP), story.scheduled(-1)).state;
    expect(applyMessage(scheduled, story.bid(1, 2)).outcome).toBe("gap");
    expect(applyMessage(scheduled, story.bid(1, 2)).state).toBe(scheduled);
    // Once it started, the same bid applies.
    const started = applyMessage(scheduled, story.started()).state;
    expect(applyMessage(started, story.bid(1, 2)).outcome).toBe("applied");
  });

  it("a duplicate, a gap or an ignored message leaves the state as it was", () => {
    const state = live();
    for (const message of [
      story.bid(3412, 2200),
      story.bid(3415, 2215),
      story.paused(3411, 2205),
    ]) {
      expect(applyMessage(state, message).state).toBe(state);
    }
  });

  it("before the first snapshot only a snapshot (or you) applies", () => {
    const empty = emptyState(DROP);
    expect(applyMessage(empty, story.bid(1, 10)).outcome).toBe("ignored");
    expect(applyMessage(empty, story.registered(5, -60)).outcome).toBe("ignored");
    expect(applyMessage(empty, story.you(0, -60)).outcome).toBe("applied");
    expect(applyMessage(empty, story.snapshot(3412, 2200)).outcome).toBe("applied");
  });

  it("a you older than the last you is ignored; one at the same seq applies", () => {
    const state = apply(story.you(3412, 2201, { balanceSantim: 8500 }));
    expect(applyMessage(state, story.you(3410, 2202)).outcome).toBe("ignored");
    const topUp = applyMessage(state, story.you(3412, 2203, { balanceSantim: 18500 }));
    expect(topUp.outcome).toBe("applied");
    expect(topUp.state.you?.balanceSantim).toBe(18500);
  });
});

describe("events", () => {
  it("a bid moves the clock, the leader, the count, the phase and the feed (newest first, 20 at most)", () => {
    const masked = story.bid(3413, 2210, { phoneMask: "+251 9•• ••• •19" });
    const { snapshot } = apply(masked);
    expect(snapshot).toMatchObject({
      seq: 3413,
      serverTime: story.at(2210),
      deadlineAt: story.at(2270),
      leaderHandle: "Meron_19",
      leaderPhoneMask: "+251 9•• ••• •19",
      bidCount: 3413,
      phaseIndex: 2,
      resetS: 60,
    });
    expect(snapshot?.recentBids.map((row) => row.seq)).toEqual([
      3413, 3412, 3411, 3410, 3409, 3408,
    ]);
    const many = Array.from({ length: 30 }, (_, i) => story.bid(3413 + i, 2210 + i));
    const feed = apply(...many).snapshot!.recentBids;
    expect(feed).toHaveLength(20);
    expect(feed[0]!.seq).toBe(3442);
    expect(new Set(feed.map((row) => row.seq)).size).toBe(20);
  });

  it("R1: a snapshot's rows show newest first in either order, and later bids go on top (F05g)", () => {
    const sent = story.snapshot(3412, 2200);
    const seqs = (rows: { seq: number }[] | undefined) => rows?.map((row) => row.seq);
    // The contract's order (0.6.0: oldest first), and the reverse: the feed is newest first either way.
    for (const recentBids of [sent.recentBids, [...sent.recentBids].reverse()]) {
      const snapshot = { ...sent, recentBids };
      const state = applyMessage(emptyState(DROP), snapshot).state;
      expect(seqs(state.snapshot?.recentBids)).toEqual([3412, 3411, 3410, 3409, 3408]);
      expect(seqs(applyMessage(state, story.bid(3413, 2210)).state.snapshot?.recentBids)).toEqual([
        3413, 3412, 3411, 3410, 3409, 3408,
      ]);
      expect(snapshot.recentBids).toBe(recentBids); // the message isn't changed
    }
    // The samples send rows as the server does.
    expect(seqs(sent.recentBids)).toEqual([3408, 3409, 3410, 3411, 3412]);
  });

  it("a bid without an opted-in number leaves the leader's mask null", () => {
    const withMask = apply(story.bid(3413, 2210, { phoneMask: "+251 9•• ••• •19" }));
    const next = applyMessage(withMask, story.bid(3414, 2211)).state;
    expect(next.snapshot?.leaderPhoneMask).toBeNull();
  });

  it("registered updates the count only", () => {
    const before = live();
    const { snapshot } = applyMessage(before, story.registered(1300, 2205)).state;
    expect(snapshot).toEqual({ ...before.snapshot, registeredCount: 1300 });
  });

  it("started makes a scheduled drop live in phase 1 and finds the next phase with core-ts", () => {
    const scheduled = story.snapshot(0, -120, {
      status: "SCHEDULED",
      startedAt: null,
      deadlineAt: null,
      phaseIndex: null,
      resetS: null,
      nextPhaseAt: null,
      leaderHandle: null,
      recentBids: [],
      bidCount: 0,
    });
    const state = [scheduled, story.registered(1290, -60), story.started()].reduce(
      (s, m) => applyMessage(s, m).state,
      emptyState(DROP),
    );
    expect(state.snapshot).toMatchObject({
      status: "LIVE",
      registeredCount: 1290,
      startedAt: story.at(0),
      deadlineAt: story.at(300),
      phaseIndex: 0,
      resetS: 300,
      nextPhaseAt: story.at(1200),
    });
  });

  it("phase.soon announces the next phase; a bid in it clears the announcement", () => {
    const soon = apply(story.phaseSoon(3412, 2640, 3));
    expect(soon.phaseSoon).toEqual({ index: 3, at: story.at(2700), resetS: 30 });
    expect(soon.snapshot?.nextPhaseAt).toBe(story.at(2700));
    const inFinal = applyMessage(soon, story.bid(3413, 2705)).state;
    expect(inFinal.snapshot).toMatchObject({
      phaseIndex: 3,
      resetS: 30,
      nextPhaseAt: story.at(3600), // LAST next (F25b)
    });
    expect(inFinal.phaseSoon).toBeNull();
  });

  it("paused keeps the event (its time is the pause time); resumed takes the new deadline and moves the next phase", () => {
    const paused = apply(story.paused(3412, 2215));
    expect(paused.snapshot?.status).toBe("PAUSED");
    expect(paused.pause?.serverTime).toBe(story.at(2215));
    const resumed = applyMessage(paused, story.resumed(3412, 2227, 12_000, 2264)).state;
    expect(resumed.pause).toBeNull();
    expect(resumed.snapshot).toMatchObject({
      status: "LIVE",
      deadlineAt: story.at(2264),
      pausedTotalMs: 12_000,
      nextPhaseAt: story.at(2712), // phase 4 from 2,700 s of running time: 12 s later
    });
  });

  it("an announced phase change moves with the pause", () => {
    const state = apply(
      story.phaseSoon(3412, 2640, 3),
      story.paused(3412, 2650),
      story.resumed(3412, 2660, 10_000, 2712),
    );
    expect(state.phaseSoon).toEqual({ index: 3, at: story.at(2710), resetS: 30 });
  });

  it("0.5.0: a lifecycle message repeated at the last bid's seq applies again (delivery is at least once)", () => {
    const once = apply(story.phaseSoon(3412, 2640, 3));
    const twice = applyMessage(once, story.phaseSoon(3412, 2645, 3));
    expect(twice.outcome).toBe("applied");
    expect(twice.state.phaseSoon).toEqual(once.phaseSoon);
    const closed = applyMessage(apply(story.bid(3413, 2210)), story.closed(3413, 2270, "Meron_19"));
    expect(closed.outcome).toBe("applied"); // a closed right after a bid shares that bid's seq
  });

  it("0.13.34 (B25a, no funding gate): a postponed always moves the start and ends nothing; an old POSTPONED drop still reads as one", () => {
    const scheduled = applyMessage(
      emptyState(DROP),
      story.snapshot(0, -2000, {
        status: "SCHEDULED",
        startedAt: null,
        deadlineAt: null,
        phaseIndex: null,
        resetS: null,
        nextPhaseAt: null,
        bidCount: 0,
        leaderHandle: null,
        leaderPhoneMask: null,
        recentBids: [],
      }),
    ).state;
    const moved = applyMessage(scheduled, story.postponed(0, -1800, 86_400));
    expect(moved.outcome).toBe("applied");
    expect(moved.state.snapshot?.status).toBe("SCHEDULED");
    expect(moved.state.snapshot?.startAt).toBe(story.at(86_400));
    expect(moved.state.end).toBeNull();
    // A drop the gate postponed before B25a: REST and snapshots still say POSTPONED, and that is no new end.
    const old = applyMessage(emptyState(DROP), { ...scheduled.snapshot!, status: "POSTPONED" });
    expect(old.state.snapshot?.status).toBe("POSTPONED");
    expect(old.state.end).toBeNull();
  });

  it.each([
    ["in the room", "gap"],
    ["outside it", "ignored"],
  ] as const)(
    "a postponed without a new start (an older server's gate) %s: %s — never an end, never a start it hasn't got (in the room the snapshot decides: F59 review L1)",
    (where, outcome) => {
      const scheduled = applyMessage(
        emptyState(DROP),
        story.snapshot(0, -2000, { status: "SCHEDULED", startedAt: null, deadlineAt: null }),
      ).state;
      const before = where === "in the room" ? scheduled : emptyState(DROP);
      const gate = { ...story.postponed(0, -1800, 86_400) } as Record<string, unknown>;
      delete gate.startAt;
      delete gate.postponedFromStartAt;
      const after = applyMessage(before, gate as unknown as Parameters<typeof applyMessage>[1]);
      expect(after.outcome).toBe(outcome);
      expect(after.state.end).toBeNull();
      expect(after.state.moved).toBeNull();
      expect(after.state.snapshot?.status ?? null).toBe(before.snapshot?.status ?? null);
      expect(after.state.snapshot?.startAt ?? null).toBe(before.snapshot?.startAt ?? null);
    },
  );

  it("0.5.0: on a cancelled drop the user's you never says leading", () => {
    const leading = apply(story.you(3412, 2201, { isLeader: true }));
    expect(leading.you?.isLeader).toBe(true);
    const cancelled = applyMessage(leading, story.cancelled(3412, 2230)).state;
    expect(cancelled.you?.isLeader).toBe(false);
    // A you that arrives after the cancel can't say it either.
    expect(
      applyMessage(cancelled, story.you(3412, 2231, { isLeader: true })).state.you?.isLeader,
    ).toBe(false);
  });

  it("closed and cancelled end the drop and keep the event", () => {
    const closed = apply(story.closed(3412, 2252, "Selam_42"));
    expect(closed.snapshot?.status).toBe("CLOSED");
    expect(closed.end).toMatchObject({ type: "closed", winnerHandle: "Selam_42", totalBids: 3412 });
    const cancelled = apply(story.cancelled(3412, 2230));
    expect(cancelled.snapshot?.status).toBe("CANCELLED");
    expect(cancelled.end?.type).toBe("cancelled");
  });
});

describe("snapshots", () => {
  it("a snapshot replaces the drop's state but keeps the user's you", () => {
    const before = apply(story.bid(3413, 2210), story.you(3413, 2210, { isLeader: false }));
    const fresh = story.snapshot(3420, 2230);
    const after = applyMessage(before, fresh).state;
    // The snapshot as sent, its feed newest first (R1).
    expect(after.snapshot).toEqual({ ...fresh, recentBids: [...fresh.recentBids].reverse() });
    expect(after.you).toBe(before.you);
  });

  it("clearYou drops it (the client resubscribes: it may have missed one)", () => {
    const state = apply(story.you(3412, 2201));
    expect(clearYou(state).you).toBeNull();
    expect(clearYou(state).youSeq).toBe(3412);
  });

  it("a PAUSED snapshot keeps the pause time only for the same pause", () => {
    const paused = apply(story.paused(3412, 2215));
    const same = story.snapshot(3412, 2220, { status: "PAUSED", deadlineAt: story.at(2252) });
    expect(applyMessage(paused, same).state.pause).toBe(paused.pause);
    // Another pause (an earlier one ended meanwhile): its time isn't known (contract request 005).
    const other = story.snapshot(3412, 2290, {
      status: "PAUSED",
      deadlineAt: story.at(2264),
      pausedTotalMs: 12_000,
    });
    expect(applyMessage(paused, other).state.pause).toBeNull();
  });

  it("a snapshot keeps an announced phase change that is still ahead, and the end of an ended drop", () => {
    const soon = apply(story.phaseSoon(3412, 2640, 3));
    expect(applyMessage(soon, story.snapshot(3415, 2650)).state.phaseSoon).toBe(soon.phaseSoon);
    const closed = apply(story.closed(3412, 2252, "Selam_42"));
    const awarded = story.snapshot(3412, 2260, { status: "AWARDED" });
    expect(applyMessage(closed, awarded).state.end).toBe(closed.end);
    expect(applyMessage(closed, story.snapshot(3412, 2260)).state.end).toBeNull();
  });
});

describe("advancePhase", () => {
  const at = (s: number) => Date.parse(story.at(s));

  it("moves to the next phase at nextPhaseAt, not before, with its reset and the boundary after it", () => {
    const state = live(); // phase 3 until 2,700 s
    expect(advancePhase(state, at(2699.999))).toBe(state);
    const next = advancePhase(state, at(2700)).snapshot;
    expect(next).toMatchObject({ phaseIndex: 3, resetS: 30, nextPhaseAt: story.at(3600) });
  });

  it("takes the announced phase and reset, and clears the announcement", () => {
    const soon = apply(story.phaseSoon(3412, 2640, 3));
    const next = advancePhase(soon, at(2700));
    expect(next.snapshot?.phaseIndex).toBe(3);
    expect(next.phaseSoon).toBeNull();
  });

  it("catches up several phases after the page slept, and never goes back", () => {
    const early = applyMessage(emptyState(DROP), story.snapshot(10, 100)).state; // phase 1
    const late = advancePhase(early, at(2750));
    expect(late.snapshot).toMatchObject({ phaseIndex: 3, resetS: 30, nextPhaseAt: story.at(3600) });
    expect(advancePhase(late, at(2800))).toBe(late);
    // On to the fifth phase, LAST at 0:10, the last one (F25b).
    const last = advancePhase(early, at(3650));
    expect(last.snapshot).toMatchObject({ phaseIndex: 4, resetS: 10, nextPhaseAt: null });
  });

  it("does nothing while paused or without a next phase", () => {
    expect(advancePhase(apply(story.paused(3412, 2215)), at(2700)).snapshot?.phaseIndex).toBe(2);
    const last = apply(story.bid(3413, 3605)); // in LAST, the last phase (F25b)
    expect(advancePhase(last, at(3700))).toBe(last);
  });

  it("without a start time it steps once to the announced phase and waits for the server", () => {
    const state = applyMessage(
      emptyState(DROP),
      story.snapshot(3412, 2200, { startedAt: null }),
    ).state;
    const next = advancePhase(state, at(2700)).snapshot;
    expect(next).toMatchObject({ phaseIndex: 3, resetS: 30, nextPhaseAt: null });
  });
});

describe("review round 1", () => {
  it("Q4/C1: a message type this build doesn't know is ignored, whatever its seq", () => {
    const state = live();
    for (const seq of [3412, 3413]) {
      const heartbeat = { type: "heartbeat", dropId: DROP, seq, serverTime: story.at(2205) };
      const { state: after, outcome } = applyMessage(state, heartbeat as unknown as DropMessage);
      expect(outcome).toBe("ignored");
      expect(after).toBe(state);
    }
  });

  it("C2: the bidder's mask goes on the leader only when the bidder is the leader", () => {
    const odd = {
      ...story.bid(3413, 2210, { phoneMask: "+251 9•• ••• •19" }),
      leaderHandle: "Selam_42",
    };
    const { snapshot } = applyMessage(live(), odd).state;
    expect(snapshot).toMatchObject({ leaderHandle: "Selam_42", leaderPhoneMask: null });
  });

  it("L6: a bid sent before a phase boundary doesn't move the phase back after the client moved on", () => {
    const at2700 = Date.parse(story.at(2700));
    const final = advancePhase(apply(story.bid(3413, 2699)), at2700); // phase 4 at 2,700 s
    expect(final.snapshot?.phaseIndex).toBe(3);
    const late = story.bid(3414, 2699.5); // sent in phase 3 (reset 60), arrives after the move
    const { snapshot } = applyMessage(final, late).state;
    expect(snapshot).toMatchObject({
      seq: 3414,
      phaseIndex: 3,
      resetS: 30,
      deadlineAt: late.deadlineAt,
    });
  });

  it("L4: a you can't say leading once a newer bid is known; one at or past the last bid can", () => {
    const leading = apply(story.you(3412, 2201, { isLeader: true }));
    expect(leading.you?.isLeader).toBe(true);
    const outbid = applyMessage(leading, story.bid(3413, 2210)).state;
    expect(outbid.you).toMatchObject({ seq: 3412, isLeader: false, balanceSantim: 8500 });
    // A late `you` from before that bid says leading: not any more.
    const late = applyMessage(outbid, story.you(3412, 2209, { isLeader: true })).state;
    expect(late.you?.isLeader).toBe(false);
    // The user's own next bid and its `you`: leading again — only once the server says so.
    const own = applyMessage(late, story.bid(3414, 2215)).state;
    expect(own.you?.isLeader).toBe(false);
    expect(applyMessage(own, story.you(3414, 2215, { isLeader: true })).state.you?.isLeader).toBe(
      true,
    );
  });

  it("L1: foldAhead takes a newer bid's clock, leader and count, not its row; an older one changes nothing", () => {
    const state = live();
    const ahead = foldAhead(state, story.bid(3415, 2215));
    expect(ahead.aheadSeq).toBe(3415);
    expect(ahead.snapshot).toMatchObject({
      seq: 3412,
      bidCount: 3415,
      leaderHandle: "Meron_19",
      deadlineAt: story.at(2275),
    });
    expect(ahead.snapshot?.recentBids[0]?.seq).toBe(3412);
    expect(foldAhead(ahead, story.bid(3414, 2214))).toBe(ahead);
    expect(foldAhead(ahead, story.bid(3415, 2215))).toBe(ahead);
    // The snapshot that resolves the gap replaces all of it.
    expect(applyMessage(ahead, story.snapshot(3416, 2216)).state.aheadSeq).toBeNull();
  });
});

describe("contract 0.6.0: a bid message can stand for several bids (fromSeq to seq)", () => {
  /** One `bid` message for bids `from`..`to`, as the server coalesces them: the last 5 rows, oldest first. */
  const coalesced = (from: number, to: number, atS: number): DropMessage => {
    const last = story.bid(to, atS);
    const rows = Array.from({ length: to - from + 1 }, (_, i) => story.bid(from + i, atS).bid);
    return { ...last, fromSeq: from, recentBids: rows.slice(-5) };
  };

  it.each<[string, DropMessage, string]>([
    ["one that starts at the next bid", coalesced(3413, 3416, 2216), "applied"],
    [
      "one that overlaps what we hold (right after a snapshot)",
      coalesced(3410, 3415, 2215),
      "applied",
    ],
    ["one that starts after a missing bid", coalesced(3414, 3416, 2216), "gap"],
    ["one whose bids are all applied", coalesced(3409, 3412, 2200), "duplicate"],
  ])("%s → %s", (_name, message, outcome) => {
    expect(applyMessage(live(), message).outcome).toBe(outcome);
  });

  it("takes the last bid's clock, leader and count, and adds only the rows above the last seq, newest first", () => {
    const { snapshot } = apply(coalesced(3410, 3415, 2215));
    expect(snapshot).toMatchObject({
      seq: 3415,
      bidCount: 3415,
      leaderHandle: story.bid(3415, 2215).leaderHandle,
      deadlineAt: story.at(2275),
    });
    expect(snapshot?.recentBids.map((row) => row.seq).slice(0, 6)).toEqual([
      3415, 3414, 3413, 3412, 3411, 3410,
    ]);
    expect(new Set(snapshot?.recentBids.map((row) => row.seq)).size).toBe(
      snapshot?.recentBids.length,
    );
  });

  it("covering more than its 5 rows: the feed gets those 5, and the next single bid applies", () => {
    const state = apply(coalesced(3413, 3420, 2220));
    expect(state.snapshot?.recentBids.map((row) => row.seq).slice(0, 6)).toEqual([
      3420, 3419, 3418, 3417, 3416, 3412,
    ]);
    expect(applyMessage(state, story.bid(3421, 2221)).outcome).toBe("applied");
  });

  it("a you of the user's own bid that came before the message covering it keeps saying leading", () => {
    const early = apply(story.you(3416, 2216, { isLeader: true }));
    expect(early.you?.isLeader).toBe(true);
    const covered = applyMessage(early, coalesced(3413, 3416, 2216)).state;
    expect(covered.you?.isLeader).toBe(true);
    // Bids after the user's own in the same message: not leading.
    const passed = applyMessage(early, coalesced(3413, 3418, 2218)).state;
    expect(passed.you?.isLeader).toBe(false);
  });
});

// F23a: a `lobby` answers a `sub` as a snapshot does — the room held before (the demo panel's previous room, a user
// who is no longer in the drop) is replaced, not kept beside it.
describe("a lobby after a room (F23a)", () => {
  it("replaces the snapshot and the you; a tick only updates the lobby", () => {
    const story = liveStory({ dropId: "d0000000-0000-4000-8000-0000000a1700", startedAtMs: 0 });
    let state = emptyState(story.dropId);
    for (const message of [story.snapshot(3410, 2200), story.you(3410, 2200)]) {
      state = applyMessage(state, message).state;
    }
    state = applyMessage(state, story.lobby(3411, 2201)).state;
    expect(state).toMatchObject({
      snapshot: null,
      you: null,
      lobby: { type: "lobby", bidCount: 3411 },
    });
    state = applyMessage(state, story.lobbyTick(3412, 2202)).state;
    expect(state.lobby).toMatchObject({ type: "lobby.tick", bidCount: 3412 });
  });

  it("a lobby older than the room held (a superseded sub's answer, again or late) is ignored: the room wins (L1)", () => {
    const story = liveStory({ dropId: "d0000000-0000-4000-8000-0000000a1700", startedAtMs: 0 });
    let state = emptyState(story.dropId);
    for (const message of [story.snapshot(3415, 2210), story.you(3415, 2210)]) {
      state = applyMessage(state, message).state;
    }
    const late = applyMessage(state, story.lobby(3410, 2200));
    expect(late.outcome).toBe("ignored");
    expect(late.state.snapshot?.seq).toBe(3415);
    expect(late.state.you).not.toBeNull();
  });
});
