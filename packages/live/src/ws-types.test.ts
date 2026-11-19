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
const validate = ajv.compile(schema);

const DROP = "6f1c2a7e-3b4d-4c5e-8f90-1a2b3c4d5e6f";
const at = (s: number) => new Date(Date.UTC(2026, 10, 19, 17, 0, s)).toISOString();
const base = (seq: number) => ({ dropId: DROP, seq, serverTime: at(30) });
const meron = { seq: 3412, handle: "Meron_19", phoneMask: null, at: at(20) };

const server = {
  snapshot: {
    ...base(3412),
    type: "snapshot",
    status: "LIVE",
    startAt: at(0),
    startedAt: at(0),
    pausedTotalMs: 0,
    deadlineAt: at(82),
    phaseIndex: 2,
    resetS: 60,
    nextPhaseAt: at(600),
    phases: [
      { fromS: 0, resetS: 300 },
      { fromS: 1200, resetS: 180 },
      { fromS: 2100, resetS: 60 },
      { fromS: 2700, resetS: 30 },
    ],
    ladderSantim: [200, 300, 500, 800, 1000, 1500, 2000, 2500, 3000, 4000],
    entryFeeSantim: 1000,
    maxSpendSantim: 16800,
    bidCount: 3412,
    registeredCount: 1284,
    leaderHandle: "Meron_19",
    leaderPhoneMask: null,
    recentBids: [
      meron,
      { seq: 3411, handle: "Selam_42", phoneMask: "+251 9•• ••• •42", at: at(5) },
    ],
    isRegistered: true,
  },
  registered: { ...base(0), type: "registered", registeredCount: 1285 },
  started: { ...base(0), type: "started", startedAt: at(0), deadlineAt: at(300), resetS: 300 },
  bid: {
    ...base(3412),
    type: "bid",
    bid: meron,
    deadlineAt: at(80),
    leaderHandle: "Meron_19",
    bidCount: 3412,
    phaseIndex: 2,
    resetS: 60,
  },
  "phase.soon": { ...base(3412), type: "phase.soon", nextPhaseIndex: 3, at: at(60), newResetS: 30 },
  paused: { ...base(3412), type: "paused", reason: "Technical check" },
  resumed: { ...base(3412), type: "resumed", deadlineAt: at(90), pausedTotalMs: 12000 },
  closed: {
    ...base(3412),
    type: "closed",
    closedAt: at(82),
    winnerHandle: "Meron_19",
    totalBids: 3412,
    finalHash: "9f2c4e",
  },
  cancelled: { ...base(3412), type: "cancelled", reason: "Supplier could not deliver" },
  you: {
    ...base(3412),
    type: "you",
    isRegistered: true,
    entryPaidSantim: 1000,
    bidsUsed: 4,
    spentSantim: 2800,
    nextBidNumber: 5,
    nextFeeSantim: 1000,
    balanceSantim: 8500,
    freeTokens: 2,
    isLeader: false,
    todaySpentSantim: 2800,
    dailyLimitSantim: 30000,
    monthSpentSantim: 2800,
    monthlyLimitSantim: 200000,
    breakUntil: null,
  },
  pong: { type: "pong", t0: 1763571630000, serverTime: at(30) },
} satisfies { [T in ServerMessage["type"]]: Extract<ServerMessage, { type: T }> };

const client = {
  sub: { type: "sub", dropId: DROP },
  unsub: { type: "unsub", dropId: DROP },
  ping: { type: "ping", t0: 1763571630000 },
} satisfies { [T in ClientMessage["type"]]: Extract<ClientMessage, { type: T }> };

describe("generated ws-types.ts", () => {
  it.each(Object.entries({ ...server, ...client }))(
    "the %s sample is valid against ws-events.schema.json",
    (_type, message) => {
      expect(validate(message), JSON.stringify(validate.errors)).toBe(true);
    },
  );

  it("the schema rejects what the types reject", () => {
    expect(validate({ ...server.bid, bid: { ...meron, extra: 1 } })).toBe(false);
    expect(validate({ ...server.you, bidsUsed: 11 })).toBe(false);
  });
});
