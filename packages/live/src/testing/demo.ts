// The live room's demo states and events (F06e): the Galaxy A17 room of the stories, put into any state by hand in
// `pnpm dev`. One definition for the CLI (`pnpm exec jiti e2e/live-demo.ts <state>`) and the mini-app's mock-only demo
// panel (apps/miniapp/src/lib/live-demo). Test data only — never imported by the main entry (entry.test.ts).
import type { DropMessage } from "../drop-state";
import type { You } from "../ws-types";
import { liveStory, type LiveStory } from "./samples";

/** 2,200 s in: phase 3 "Hot", 0:52 on the clock. */
export const DEMO_HOT_S = 2200;
/** 2,750 s in: phase 4 "Final". */
export const DEMO_FINAL_S = 2750;

/** The user (the stories' even seqs, the mock's `me.handle`). */
export const DEMO_USER = "Selam_42";

const leadingYou: Partial<You> = {
  isLeader: true,
  bidsUsed: 5,
  spentSantim: 3800,
  nextBidNumber: 6,
  nextFeeSantim: 1500,
};

/** The frames' user pays: the stories' Selam_42 holds 2 free bids, which F06b's button names ("Bid · free bid"). */
const paying = (messages: DropMessage[]) =>
  messages.map((message) => (message.type === "you" ? { ...message, freeTokens: 0 } : message));

type RoomOf = (story: LiveStory) => DropMessage[];

/** Each room: how far in it opens, and its snapshot + `you`. */
const ROOMS = {
  leading: [DEMO_HOT_S, (s) => [s.snapshot(312, DEMO_HOT_S), s.you(312, DEMO_HOT_S, leadingYou)]],
  "not-yet": [
    DEMO_HOT_S,
    (s) => {
      const snapshot = s.snapshot(311, DEMO_HOT_S);
      const others = ["Meron_19", "Abel_77", "Hana_8"];
      return [
        {
          ...snapshot,
          leaderHandle: "Meron_19",
          // Oldest first: the newest row (the last) is the leader's.
          recentBids: snapshot.recentBids.map((row, i, rows) => ({
            ...row,
            handle: others[(rows.length - 1 - i) % 3]!,
          })),
        },
        s.you(311, DEMO_HOT_S, {
          bidsUsed: 0,
          spentSantim: 1000,
          nextBidNumber: 1,
          nextFeeSantim: 200,
        }),
      ];
    },
  ],
  outbid: [DEMO_HOT_S, (s) => [s.snapshot(311, DEMO_HOT_S), s.you(311, DEMO_HOT_S)]],
  "free-bid": [
    DEMO_HOT_S,
    (s) => [s.snapshot(311, DEMO_HOT_S), s.you(311, DEMO_HOT_S, { freeTokens: 2 })],
  ],
  final: [
    DEMO_FINAL_S,
    (s) => [
      s.snapshot(312, DEMO_FINAL_S, { deadlineAt: s.at(DEMO_FINAL_S + 25) }),
      s.you(312, DEMO_FINAL_S),
    ],
  ],
  ended: [
    DEMO_HOT_S,
    (s) => [
      s.snapshot(312, DEMO_HOT_S, { deadlineAt: s.at(DEMO_HOT_S - 1) }),
      s.you(312, DEMO_HOT_S),
    ],
  ],
  topup: [
    DEMO_HOT_S,
    (s) => [
      s.snapshot(311, DEMO_HOT_S),
      s.you(311, DEMO_HOT_S, { balanceSantim: 400, freeTokens: 0 }),
    ],
  ],
  "topup-final": [
    DEMO_FINAL_S,
    (s) => [
      s.snapshot(311, DEMO_FINAL_S, { deadlineAt: s.at(DEMO_FINAL_S + 24) }),
      s.you(311, DEMO_FINAL_S, { balanceSantim: 400, freeTokens: 0 }),
    ],
  ],
  "all-used": [
    DEMO_HOT_S,
    (s) => [
      s.snapshot(311, DEMO_HOT_S),
      s.you(311, DEMO_HOT_S, {
        bidsUsed: 10,
        nextBidNumber: null,
        nextFeeSantim: null,
        spentSantim: 16800,
      }),
    ],
  ],
  daily: [
    DEMO_HOT_S,
    (s) => [
      s.snapshot(311, DEMO_HOT_S),
      s.you(311, DEMO_HOT_S, { todaySpentSantim: 29_500, freeTokens: 0 }),
    ],
  ],
  monthly: [
    DEMO_HOT_S,
    (s) => [
      s.snapshot(311, DEMO_HOT_S),
      s.you(311, DEMO_HOT_S, { monthSpentSantim: 199_500, freeTokens: 0 }),
    ],
  ],
  "near-limit": [
    DEMO_HOT_S,
    (s) => [s.snapshot(311, DEMO_HOT_S), s.you(311, DEMO_HOT_S, { todaySpentSantim: 24_600 })],
  ],
  spectator: [
    DEMO_HOT_S,
    (s) => [
      s.snapshot(312, DEMO_HOT_S, { isRegistered: false }),
      s.you(312, DEMO_HOT_S, { isRegistered: false, bidsUsed: 0, isLeader: false }),
    ],
  ],
  paused: [
    DEMO_HOT_S,
    (s) => [
      s.snapshot(312, DEMO_HOT_S, { status: "PAUSED" }),
      s.paused(312, DEMO_HOT_S),
      s.you(312, DEMO_HOT_S),
    ],
  ],
} satisfies Record<string, readonly [number, RoomOf]>;

export type DemoRoomName = keyof typeof ROOMS;
export const DEMO_ROOMS = Object.keys(ROOMS) as DemoRoomName[];

export interface DemoRoom {
  /** The fake live server's `reply` for every `sub` of the drop: the snapshot, then the rest. */
  messages: DropMessage[];
  /** The story's start on the server's clock: events pushed later continue its time. */
  startedAtMs: number;
  /** The room's last bid seq (the snapshot's). */
  seq: number;
}

/**
 * A room as the user opens (or reconnects) into it. The user pays for bids except in `free-bid`, as in the frames.
 * `after`: the highest seq the page has been sent. The room's seqs then start above it, since the client ignores a
 * `you` older than the last one it applied, across reconnects too (drop-state.ts); who bid stays as in the room.
 */
export function demoRoom(
  name: DemoRoomName,
  { dropId, nowMs, after }: { dropId: string; nowMs: number; after?: number },
): DemoRoom {
  const [atS, build] = ROOMS[name];
  const startedAtMs = nowMs - atS * 1000;
  const built = build(liveStory({ dropId, startedAtMs }));
  const paid = name === "free-bid" ? built : paying(built);
  const base = paid.find((message) => message.type === "snapshot")!.seq;
  const by = after !== undefined && after >= base ? after + 1 - base : 0;
  const messages = by === 0 ? paid : paid.map((message) => shiftSeq(message, by));
  return { messages, startedAtMs, seq: base + by };
}

function shiftSeq(message: DropMessage, by: number): DropMessage {
  if (message.type !== "snapshot") return { ...message, seq: message.seq + by };
  return {
    ...message,
    seq: message.seq + by,
    bidCount: message.bidCount + by,
    recentBids: message.recentBids.map((row) => ({ ...row, seq: row.seq + by })),
  };
}

export const DEMO_EVENTS = [
  "bid",
  "accepted",
  "accepted-first",
  "phase",
  "silence",
  "closed",
  "cancelled",
] as const;
export type DemoEventName = (typeof DEMO_EVENTS)[number];

/**
 * The room seq each event assumes when the caller doesn't know it (the stateless CLI), so it sends what e2e/live-demo.ts
 * sent before F06e: `bid` and `accepted*` go at this seq + 1 (313, and 312: the user's bid after the outbid room's
 * 311), the others at this seq (313).
 */
export const DEMO_EVENT_CLI_SEQ: Record<DemoEventName, number> = {
  bid: 312,
  accepted: 311,
  "accepted-first": 311,
  phase: 313,
  silence: 313,
  closed: 313,
  cancelled: 313,
};

export interface DemoEventOptions {
  dropId: string;
  nowMs: number;
  /** The room's story start (its time continues). Default: now is 2,200 s in (phase 3), as the CLI always assumed. */
  startedAtMs?: number;
  /**
   * The room's last bid seq. A `bid` (and `accepted*`) is the next one; a lifecycle event carries this one (the
   * client resubscribes on any other: drop-state.ts). Default: DEMO_EVENT_CLI_SEQ.
   */
  seq?: number;
  /** Who bids in `bid`. Default Meron_19. */
  bidder?: string;
}

/** An event for the open room: its messages, or "silence" (the fake server's C10: the socket goes quiet). */
export function demoEvent(
  name: DemoEventName,
  {
    dropId,
    nowMs,
    startedAtMs = nowMs - DEMO_HOT_S * 1000,
    seq = DEMO_EVENT_CLI_SEQ[name],
    bidder = "Meron_19",
  }: DemoEventOptions,
): DropMessage[] | "silence" {
  const s = liveStory({ dropId, startedAtMs });
  const now = (nowMs - startedAtMs) / 1000;
  switch (name) {
    case "bid":
      return [s.bid(seq + 1, now, { handle: bidder })];
    case "accepted":
      return [
        s.bid(seq + 1, now, { handle: DEMO_USER }),
        s.you(seq + 1, now, { ...leadingYou, freeTokens: 0 }),
      ];
    case "accepted-first":
      return [
        s.bid(seq + 1, now, { handle: DEMO_USER }),
        s.you(seq + 1, now, {
          isLeader: true,
          bidsUsed: 1,
          spentSantim: 1200,
          nextBidNumber: 2,
          nextFeeSantim: 300,
          freeTokens: 0,
        }),
      ];
    case "phase":
      return [{ ...s.phaseSoon(seq, now, 3), at: s.at(now + 60) }];
    case "silence":
      return "silence";
    case "closed":
      return [s.closed(seq, now, "Meron_19")];
    case "cancelled":
      return [s.cancelled(seq, now)];
  }
}
