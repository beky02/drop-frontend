// Put the live room into a state by hand, for trying F06a in `pnpm dev` (mock mode): it drives the local fake live
// server (127.0.0.1:4175, `pnpm fake-live` or `pnpm dev`) in its default scope, for the mock's Galaxy A17.
//
//   pnpm exec jiti e2e/live-demo.ts <state>
//   then open http://localhost:3000/drop/live/?id=d0000000-0000-4000-8000-0000000a1700
//
// Room states (the page reconnects and gets them): leading, not-yet, outbid, free-bid, final, ended, topup,
// topup-final, all-used, daily, monthly, near-limit, spectator, paused. The user pays for bids (no free bids) except
// in free-bid, as in the frames.
// Events on the open room: bid (Meron_19 outbids now), accepted / accepted-first (the server's `you` after the user's
// bid 5 / first bid: C3), phase (final phase in 1:00), silence (C10, back in ~6 s), closed, cancelled.
// Bids (F06b): the browser mock answers POST /bids; its Galaxy A17 feed ends at bid 312, so the room starts at 311 and
// a 201's seq is 313. A reload resets the mock (bids used 4, Meron_19 leading): reload before each bid you try.
// Test tooling only: nothing here is bundled.
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import type { DropMessage } from "../packages/live/src/drop-state";
import { liveStory, type LiveStory } from "../packages/live/src/testing/index";
import type { ServerMessage } from "../packages/live/src/ws-types";

const CONTROL = "http://127.0.0.1:4175/control";
const DROP = FIXTURE_IDS.galaxy;
const HOT = 2200; // phase 3 "Hot", 0:52 left
const FINAL = 2750; // phase 4 "Final"

async function control(operation: object) {
  const response = await fetch(CONTROL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(operation),
  });
  if (!response.ok)
    throw new Error(`fake live server: ${response.status} ${await response.text()}`);
}

const storyAt = (at: number) => liveStory({ dropId: DROP, startedAtMs: Date.now() - at * 1000 });
const nowIn = (story: LiveStory) => (Date.now() - story.startedAtMs) / 1000;
const leadingYou = {
  isLeader: true,
  bidsUsed: 5,
  spentSantim: 3800,
  nextBidNumber: 6,
  nextFeeSantim: 1500,
};

/** The frames' user pays: the stories' Selam_42 holds 2 free bids, which F06b's button names ("Bid · free bid"). */
const paying = (messages: DropMessage[]) =>
  messages.map((message) => (message.type === "you" ? { ...message, freeTokens: 0 } : message));

/** States the room is opened (or reconnected) into. */
const ROOMS: Record<string, () => DropMessage[]> = {
  leading: () => {
    const s = storyAt(HOT);
    return [s.snapshot(312, HOT), s.you(312, HOT, leadingYou)];
  },
  "not-yet": () => {
    const s = storyAt(HOT);
    const snapshot = s.snapshot(311, HOT);
    const others = ["Meron_19", "Abel_77", "Hana_8"];
    return [
      {
        ...snapshot,
        leaderHandle: "Meron_19",
        recentBids: snapshot.recentBids.map((row, i) => ({ ...row, handle: others[i % 3]! })),
      },
      s.you(311, HOT, { bidsUsed: 0, spentSantim: 1000, nextBidNumber: 1, nextFeeSantim: 200 }),
    ];
  },
  outbid: () => {
    const s = storyAt(HOT);
    return [s.snapshot(311, HOT), s.you(311, HOT)];
  },
  "free-bid": () => {
    const s = storyAt(HOT);
    return [s.snapshot(311, HOT), s.you(311, HOT, { freeTokens: 2 })];
  },
  final: () => {
    const s = storyAt(FINAL);
    return [s.snapshot(312, FINAL, { deadlineAt: s.at(FINAL + 25) }), s.you(312, FINAL)];
  },
  ended: () => {
    const s = storyAt(HOT);
    return [s.snapshot(312, HOT, { deadlineAt: s.at(HOT - 1) }), s.you(312, HOT)];
  },
  topup: () => {
    const s = storyAt(HOT);
    return [s.snapshot(311, HOT), s.you(311, HOT, { balanceSantim: 400, freeTokens: 0 })];
  },
  "topup-final": () => {
    const s = storyAt(FINAL);
    return [
      s.snapshot(311, FINAL, { deadlineAt: s.at(FINAL + 24) }),
      s.you(311, FINAL, { balanceSantim: 400, freeTokens: 0 }),
    ];
  },
  "all-used": () => {
    const s = storyAt(HOT);
    return [
      s.snapshot(311, HOT),
      s.you(311, HOT, {
        bidsUsed: 10,
        nextBidNumber: null,
        nextFeeSantim: null,
        spentSantim: 16800,
      }),
    ];
  },
  daily: () => {
    const s = storyAt(HOT);
    return [s.snapshot(311, HOT), s.you(311, HOT, { todaySpentSantim: 29_500, freeTokens: 0 })];
  },
  monthly: () => {
    const s = storyAt(HOT);
    return [s.snapshot(311, HOT), s.you(311, HOT, { monthSpentSantim: 199_500, freeTokens: 0 })];
  },
  "near-limit": () => {
    const s = storyAt(HOT);
    return [s.snapshot(311, HOT), s.you(311, HOT, { todaySpentSantim: 24_600 })];
  },
  spectator: () => {
    const s = storyAt(HOT);
    return [
      s.snapshot(312, HOT, { isRegistered: false }),
      s.you(312, HOT, { isRegistered: false, bidsUsed: 0, isLeader: false }),
    ];
  },
  paused: () => {
    const s = storyAt(HOT);
    return [s.snapshot(312, HOT, { status: "PAUSED" }), s.paused(312, HOT), s.you(312, HOT)];
  },
};

/** Events pushed to the room that is open now (its sockets in the default scope). */
const EVENTS: Record<string, () => ServerMessage[] | "silence"> = {
  bid: () => {
    const s = storyAt(HOT);
    return [s.bid(313, nowIn(s))];
  },
  accepted: () => {
    const s = storyAt(HOT);
    const now = nowIn(s);
    return [s.bid(312, now), s.you(312, now, { ...leadingYou, freeTokens: 0 })];
  },
  "accepted-first": () => {
    const s = storyAt(HOT);
    const now = nowIn(s);
    return [
      s.bid(312, now),
      s.you(312, now, {
        isLeader: true,
        bidsUsed: 1,
        spentSantim: 1200,
        nextBidNumber: 2,
        nextFeeSantim: 300,
        freeTokens: 0,
      }),
    ];
  },
  phase: () => {
    const s = storyAt(HOT);
    const now = nowIn(s);
    return [{ ...s.phaseSoon(313, now, 3), at: s.at(now + 60) }];
  },
  silence: () => "silence",
  closed: () => {
    const s = storyAt(HOT);
    return [s.closed(313, nowIn(s), "Meron_19")];
  },
  cancelled: () => {
    const s = storyAt(HOT);
    return [s.cancelled(313, nowIn(s))];
  },
};

const state = process.argv[2] ?? "";
if (ROOMS[state]) {
  await control({ do: "reset" }); // cuts the open sockets: the room reconnects and subscribes again
  const messages = ROOMS[state]();
  await control({
    do: "reply",
    dropId: DROP,
    messages: state === "free-bid" ? messages : paying(messages),
  });
  console.log(`room → ${state} (the page reconnects in a moment)`);
} else if (EVENTS[state]) {
  const event = EVENTS[state]();
  await control(event === "silence" ? { do: "silence" } : { do: "push", messages: event });
  console.log(`pushed ${state}`);
} else {
  console.log(
    `usage: pnpm exec jiti e2e/live-demo.ts <state>\n  rooms: ${Object.keys(ROOMS).join(", ")}\n  events: ${Object.keys(EVENTS).join(", ")}`,
  );
  process.exitCode = 1;
}
