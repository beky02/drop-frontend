// What useLiveDrop returns: status, phase and the server-clock countdown.
import { describe, expect, it } from "vitest";
import { applyMessage, emptyState, type DropMessage } from "./drop-state";
import { liveStory } from "./testing/samples";
import { toView } from "./view";
import type { Paused } from "./ws-types";

const DROP = "6f1c2a7e-3b4d-4c5e-8f90-1a2b3c4d5e6f";
const story = liveStory({ dropId: DROP, startedAtMs: Date.UTC(2026, 10, 19, 17, 0, 0) });
const state = (...messages: DropMessage[]) =>
  messages.reduce((s, m) => applyMessage(s, m).state, emptyState(DROP));
const at = (s: number) => Date.parse(story.at(s));

// The phone's clock runs 90 s ahead of the server's: serverTime − Date.now() = −90,000.
const OFFSET = -90_000;
const client = (serverS: number) => at(serverS) - OFFSET;

/**
 * A `paused` as a server before B21 sent it (no `pausedAt`, no `remainingMs`): the clock is worked out. Required since
 * 0.13.17, so the cast: the fallback stays for a server behind the contract.
 */
const beforeB21 = ({ pausedAt: _at, remainingMs: _left, ...paused }: Paused): Paused =>
  paused as Paused;

describe("toView", () => {
  it("is empty and connecting before a snapshot", () => {
    const view = toView(emptyState(DROP), "connecting", null);
    expect(view).toMatchObject({
      status: null,
      snapshot: null,
      you: null,
      phase: null,
      pause: null,
      end: null,
    });
    expect(view.remainingMs(Date.now())).toBeNull();
    expect(Object.isFrozen(view)).toBe(true);
  });

  it("gives the server's phase and the number of phases", () => {
    const view = toView(state(story.snapshot(3412, 2200)), "live", OFFSET);
    expect(view.status).toBe("LIVE");
    expect(view.phase).toEqual({ index: 2, count: 5, resetS: 60, nextAt: story.at(2700) });
  });

  it("counts down on the server's clock with the offset (0:52 at 2,200 s)", () => {
    const view = toView(state(story.snapshot(3412, 2200)), "live", OFFSET);
    expect(view.remainingMs(client(2200))).toBe(52_000);
    expect(view.remainingMs(client(2251.75))).toBe(250);
    expect(view.remainingMs(client(2300))).toBe(0);
  });

  it("has no countdown before the first pong", () => {
    expect(toView(state(story.snapshot(3412, 2200)), "connecting", null).remainingMs(0)).toBeNull();
  });

  it("stands still at the pause time while paused, whatever the clock says", () => {
    const view = toView(
      state(story.snapshot(3412, 2200), beforeB21(story.paused(3412, 2215))),
      "live",
      OFFSET,
    );
    expect(view.status).toBe("PAUSED");
    expect(view.remainingMs(client(2215))).toBe(37_000);
    expect(view.remainingMs(client(2400))).toBe(37_000);
  });

  it("R4: a PAUSED snapshot with pausedAt is frozen at deadlineAt − pausedAt, without a paused event (F05g)", () => {
    // Paused at 2,215 s with 0:52 left on the clock (deadline 2,267 s); the snapshot is read at 2,230 s.
    const snapshot = story.snapshot(3412, 2230, {
      status: "PAUSED",
      deadlineAt: story.at(2267),
      pausedAt: story.at(2215),
    });
    const view = toView(state(snapshot), "live", OFFSET);
    expect(view.pause).toBeNull();
    expect(view.remainingMs(client(2230))).toBe(52_000);
    expect(view.remainingMs(client(2400))).toBe(52_000);
  });

  it("R4: after a resume, a second pause freezes at its own time, not the snapshot's old pausedAt (review C1)", () => {
    // Paused at 2,215 s (snapshot), resumed at 2,240 s with the deadline at 2,292 s, paused again at 2,250 s.
    const snapshot = story.snapshot(3412, 2230, {
      status: "PAUSED",
      deadlineAt: story.at(2267),
      pausedAt: story.at(2215),
    });
    const resumed = story.resumed(3412, 2240, 25_000, 2292);
    const live = state(snapshot, resumed);
    expect(live.snapshot?.pausedAt ?? null).toBeNull(); // set only while PAUSED (the contract)
    const view = toView(
      state(snapshot, resumed, beforeB21(story.paused(3412, 2250))),
      "live",
      OFFSET,
    );
    expect(view.remainingMs(client(2260))).toBe(42_000); // 2,292 − 2,250
  });

  it("has no countdown for a PAUSED snapshot without a pause time (contract request 005)", () => {
    const view = toView(state(story.snapshot(3412, 2200, { status: "PAUSED" })), "live", OFFSET);
    expect(view.pause).toBeNull();
    expect(view.remainingMs(client(2215))).toBeNull();
  });

  it("reads 0 once the drop has ended, and nothing before the start", () => {
    const ended = state(story.snapshot(3412, 2200), story.closed(3412, 2252, "Selam_42"));
    expect(toView(ended, "live", OFFSET).remainingMs(client(2240))).toBe(0);
    const scheduled = state(
      story.snapshot(0, -60, {
        status: "SCHEDULED",
        startedAt: null,
        deadlineAt: null,
        phaseIndex: null,
        resetS: null,
        nextPhaseAt: null,
      }),
    );
    const view = toView(scheduled, "live", OFFSET);
    expect(view.phase).toBeNull();
    expect(view.remainingMs(client(-60))).toBeNull();
  });
});

describe("toView with the previous view (P4)", () => {
  it("keeps phase and remainingMs while nothing in them changed", () => {
    const first = state(story.snapshot(3412, 2200));
    const a = toView(first, "live", OFFSET);
    const b = toView(first, "stale", OFFSET, a);
    expect(b).not.toBe(a);
    expect(b.phase).toBe(a.phase);
    expect(b.remainingMs).toBe(a.remainingMs);
    // A bid in the same phase: the phase is the same object, the countdown a new one.
    const c = toView(applyMessage(first, story.bid(3413, 2210)).state, "live", OFFSET, b);
    expect(c.phase).toBe(a.phase);
    expect(c.remainingMs).not.toBe(a.remainingMs);
    expect(c.remainingMs(client(2210))).toBe(60_000);
    // A new offset: a new countdown.
    expect(toView(first, "live", OFFSET + 5, a).remainingMs).not.toBe(a.remainingMs);
  });
});
