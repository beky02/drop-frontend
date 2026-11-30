// One sample of every live message, typed with the generated ws-types.ts and validated at runtime against
// contracts/ws-events.schema.json: the generated types and the schema agree, and a renamed field in the
// contract breaks typecheck here (F01b AC 2). Values follow the design's Galaxy A17 live room.
import { readFileSync } from "node:fs";
import { Ajv2020 } from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { describe, expect, it } from "vitest";
import type { ClientMessage, ServerMessage } from "./index";

const schema = JSON.parse(
  readFileSync(new URL("../../../contracts/ws-events.schema.json", import.meta.url), "utf8"),
) as object;
// strictRequired off: the schema's `base` requires `type`, which each message declares, not `base` itself.
const ajv = new Ajv2020({ allErrors: true, strict: true, strictRequired: false });
addFormats.default(ajv);
for (const keyword of ["x-implemented", "x-task", "x-pending", "x-unimplemented-values"]) {
  ajv.addKeyword(keyword);
}
const validate = ajv.compile(schema);

const DROP = "6f1c2a7e-3b4d-4c5e-8f90-1a2b3c4d5e6f";
// Schema samples, not fixtures (F01c and F05 build theirs). They still tell one consistent story, checked
// below: the Galaxy A17 drop started at 20:00 Addis (17:00Z); 2,200 s in it is in phase 3 ("Hot", 1:00);
// Selam_42 placed bid #4 (seq 3412), then Meron_19 outbid them (seq 3413) — C5.
const START = Date.UTC(2026, 10, 19, 17, 0, 0);
const at = (s: number) => new Date(START + s * 1000).toISOString();
const base = (seq: number, s: number) => ({ dropId: DROP, seq, serverTime: at(s) });
// Neither bidder opted in to show their number (design-spec §8.3: default OFF), so no phoneMask.
const selam = { seq: 3412, handle: "Selam_42", phoneMask: null, at: at(2192) };
const meron = { seq: 3413, handle: "Meron_19", phoneMask: null, at: at(2210) };

const server = {
  snapshot: {
    ...base(3412, 2200),
    type: "snapshot",
    status: "LIVE",
    startAt: at(0),
    startedAt: at(0),
    pausedTotalMs: 0,
    deadlineAt: at(2252), // 0:52 left (C1)
    phaseIndex: 2,
    resetS: 60,
    nextPhaseAt: at(2700),
    phases: [
      { fromS: 0, resetS: 300, kind: "WARMUP" },
      { fromS: 1200, resetS: 180, kind: "HEATING" },
      { fromS: 2100, resetS: 60, kind: "HOT" },
      { fromS: 2700, resetS: 30, kind: "FINAL" },
    ],
    ladderSantim: [200, 300, 500, 800, 1000, 1500, 2000, 2500, 3000, 4000],
    maxBids: 10,
    entryFeeSantim: 1000,
    maxSpendSantim: 16800,
    bidCount: 3412,
    registeredCount: 1284,
    leaderHandle: "Selam_42",
    leaderPhoneMask: null,
    recentBids: [selam, { seq: 3411, handle: "Meron_19", phoneMask: null, at: at(2170) }],
    isRegistered: true,
  },
  registered: { ...base(0, -120), type: "registered", registeredCount: 1284 },
  started: { ...base(0, 0), type: "started", startedAt: at(0), deadlineAt: at(300), resetS: 300 },
  bid: {
    ...base(3413, 2210),
    type: "bid",
    bid: meron,
    deadlineAt: at(2270), // 2210 + 60: a bid never shortens the clock
    leaderHandle: "Meron_19",
    bidCount: 3413,
    phaseIndex: 2,
    resetS: 60,
  },
  "phase.soon": {
    ...base(3413, 2640),
    type: "phase.soon",
    nextPhaseIndex: 3,
    at: at(2700),
    newResetS: 30,
  },
  // 0.13.0 (B21): when the pause began, and the clock's time left then (2270 − 2215 s).
  paused: {
    ...base(3413, 2215),
    type: "paused",
    reason: "Technical check",
    pausedAt: at(2215),
    remainingMs: 55_000,
  },
  resumed: { ...base(3413, 2227), type: "resumed", deadlineAt: at(2282), pausedTotalMs: 12000 },
  closed: {
    ...base(3413, 2282),
    type: "closed",
    closedAt: at(2282),
    winnerHandle: "Meron_19",
    totalBids: 3413,
    finalHash: "9f2c4e",
  },
  cancelled: { ...base(3413, 2230), type: "cancelled", reason: "Supplier could not deliver" },
  // 0.5.0: the funding gate found too few registrations (sent before the start: no bids, seq 0).
  // 0.13.0 (B25): moved a day later; still SCHEDULED, nothing refunded.
  postponed: {
    ...base(0, -1800),
    type: "postponed",
    startAt: at(86_400),
    postponedFromStartAt: at(0),
  },
  // 0.13.0 (B21): what a player who hasn't joined sees of the same drop at 2,210 s: the clock and the counts only.
  lobby: {
    ...base(3413, 2210),
    type: "lobby",
    status: "LIVE",
    deadlineAt: at(2270),
    pausedAt: null,
    phase: { index: 2, kind: "HOT", resetS: 60 },
    nextPhaseAt: at(2700),
    registeredCount: 1284,
    bidCount: 3413,
    joinOpen: true,
  },
  "lobby.tick": {
    ...base(3414, 2212),
    type: "lobby.tick",
    status: "LIVE",
    deadlineAt: at(2272),
    pausedAt: null,
    phase: { index: 2, kind: "HOT", resetS: 60 },
    nextPhaseAt: at(2700),
    registeredCount: 1285,
    bidCount: 3414,
    joinOpen: true,
  },
  you: {
    ...base(3413, 2210),
    type: "you",
    isRegistered: true,
    entryPaidSantim: 1000,
    bidsUsed: 4,
    maxBids: 10,
    spentSantim: 2800, // entry ETB 10 + bids ETB 2 + 3 + 5 + 8
    nextBidNumber: 5,
    nextFeeSantim: 1000, // "Bid back · ETB 10"
    balanceSantim: 8500,
    freeTokens: 0,
    isLeader: false,
    todaySpentSantim: 2800,
    dailyLimitSantim: 30000,
    monthSpentSantim: 2800,
    monthlyLimitSantim: 200000,
    breakUntil: null,
  },
  // The client sent the ping 150 ms before 2,200 s by its own clock: a realistic offset, not a year.
  pong: { type: "pong", t0: START + 2_200_000 - 150, serverTime: at(2200) },
  // 0.6.0: a `sub` the channel can't serve; no seq.
  error: { type: "error", code: "NOT_FOUND", dropId: DROP, serverTime: at(2200) },
} satisfies { [T in ServerMessage["type"]]: Extract<ServerMessage, { type: T }> };

const client = {
  sub: { type: "sub", dropId: DROP },
  unsub: { type: "unsub", dropId: DROP },
  ping: { type: "ping", t0: START + 2_200_000 - 150 },
} satisfies { [T in ClientMessage["type"]]: Extract<ClientMessage, { type: T }> };

describe("generated ws-types.ts", () => {
  it.each(Object.entries({ ...server, ...client }))(
    "the %s sample is valid against ws-events.schema.json",
    (_type, message) => {
      expect(validate(message), JSON.stringify(validate.errors)).toBe(true);
    },
  );

  it("the schema rejects an extra bid-row field and bidsUsed above 10", () => {
    expect(validate({ ...server.bid, bid: { ...meron, extra: 1 } })).toBe(false);
    expect(validate({ ...server.you, bidsUsed: 11 })).toBe(false);
  });

  it("the samples tell one consistent story", () => {
    const ms = (iso: string | null | undefined) => Date.parse(iso ?? "");
    const snapshot = server.snapshot;
    expect(server.bid.seq).toBe(snapshot.seq + 1);
    expect(ms(server.bid.deadlineAt)).toBeGreaterThanOrEqual(ms(snapshot.deadlineAt));
    const elapsedS = (ms(snapshot.serverTime) - ms(snapshot.startedAt)) / 1000;
    const phase = snapshot.phases.findLastIndex((p) => p.fromS <= elapsedS);
    expect(snapshot.phaseIndex).toBe(phase);
    expect(snapshot.resetS).toBe(snapshot.phases[phase]!.resetS);
    expect((ms(snapshot.nextPhaseAt) - ms(snapshot.startedAt)) / 1000).toBe(
      snapshot.phases[phase + 1]!.fromS,
    );
    expect(ms(server["phase.soon"].at)).toBe(ms(snapshot.nextPhaseAt));
    expect(Math.abs(ms(server.pong.serverTime) - server.pong.t0)).toBeLessThan(1000);
  });
});
