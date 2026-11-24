// F06h plan D1: on a page load the fake live server is told the simulated drop's Galaxy A17 as the fresh mock holds it
// (the fixture), so a reload or a fresh fake server never leaves the room on a skeleton or in a bounce loop.
import { FIXTURE_IDS, createMockApi } from "@drop/api/mocks";
import type { DropMessage } from "@drop/live";
import { createSchemaValidator } from "@drop/live/validate";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BOOT_TIMEOUT_MS, bootFakeLive } from "./boot";
import { SIM_FLAG_KEY, SIM_RANDOM_KEY, setSimFlag, simFlagOn, simRandom } from "./flag";

const DROP = FIXTURE_IDS.galaxy;
const checkServer = createSchemaValidator("ServerMessage");

type Operation = { do: string; dropId?: string; messages?: DropMessage[] };

function storage(initial: Record<string, string> = {}): Storage {
  const values = new Map(Object.entries(initial));
  return {
    get length() {
      return values.size;
    },
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    key: (i) => [...values.keys()][i] ?? null,
    removeItem: (key) => void values.delete(key),
    setItem: (key, value) => void values.set(key, String(value)),
  };
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("the reload alignment (F06h plan D1)", () => {
  it("resets the fake live server, then replies with the fixture's live Galaxy A17 and the user's you", async () => {
    const mock = createMockApi();
    const operations: Operation[] = [];
    const nowMs = Date.now();
    expect(
      await bootFakeLive({
        db: mock.db,
        control: async (operation) => void operations.push(operation as Operation),
        now: () => nowMs,
      }),
    ).toBe(true);
    expect(operations.map((op) => op.do)).toEqual(["reset", "reply"]);
    const [snapshot, you] = operations[1]!.messages!;
    expect(operations[1]!.dropId).toBe(DROP);
    const drop = mock.db.drops[DROP]!;
    // The fixture as the mock serves it: live, Meron_19 leading after seq 312, the user in with 4 bids.
    expect(snapshot).toMatchObject({
      type: "snapshot",
      seq: 312,
      status: "LIVE",
      startedAt: drop.startAt,
      deadlineAt: drop.deadlineAt,
      phaseIndex: 2,
      bidCount: 312,
      registeredCount: 1284,
      leaderHandle: "Meron_19",
      leaderPhoneMask: "+251 9•• ••• •19", // Meron_19 opted in: their last row carries the mask (review C5)
      isRegistered: true,
    });
    expect(you).toMatchObject({
      type: "you",
      seq: 312,
      bidsUsed: 4,
      spentSantim: 2800,
      balanceSantim: mock.db.wallet.balanceSantim,
      isLeader: false,
    });
    expect(operations[1]!.messages!.map(checkServer)).toEqual([null, null]);
  });

  it("a fake live server that refuses or never answers doesn't hold up the mock's start", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const db = createMockApi().db;
    expect(
      await bootFakeLive({
        db,
        control: async () => {
          throw new Error("not running");
        },
      }),
    ).toBe(false);
    vi.useFakeTimers();
    const hung = bootFakeLive({ db, control: () => new Promise(() => {}) });
    await vi.advanceTimersByTimeAsync(BOOT_TIMEOUT_MS);
    expect(await hung).toBe(false);
    expect(warn).toHaveBeenCalledTimes(2);
    // A mock it can't describe (no such drop) is the same: false, never a rejected start (review Q3).
    const empty = createMockApi().db;
    delete empty.drops[DROP];
    expect(await bootFakeLive({ db: empty, control: async () => {} })).toBe(false);
    expect(warn).toHaveBeenCalledTimes(3);
  });

  it("on once a simulated drop ran in the tab, and by default under next dev; off otherwise", () => {
    expect(simFlagOn(storage(), false)).toBe(false);
    expect(simFlagOn(storage(), true)).toBe(true);
    const tab = storage();
    setSimFlag(tab);
    expect(tab.getItem(SIM_FLAG_KEY)).toBe("on");
    expect(simFlagOn(tab, false)).toBe(true);
    // Storage that throws (blocked site data): next dev's default, nothing thrown.
    const blocked = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    } as unknown as Storage;
    expect(simFlagOn(blocked, false)).toBe(false);
    expect(simFlagOn(blocked, true)).toBe(true);
    expect(() => setSimFlag(blocked)).not.toThrow();
  });

  it("the bots' randomness: fixed by the tab for e2e (0 ≤ r < 1), else Math.random (review Q1)", () => {
    const fixed = simRandom(storage({ [SIM_RANDOM_KEY]: "0.1" }));
    expect([fixed(), fixed()]).toEqual([0.1, 0.1]);
    expect(simRandom(storage())).toBe(Math.random);
    expect(simRandom(storage({ [SIM_RANDOM_KEY]: "1" }))).toBe(Math.random);
    expect(simRandom(storage({ [SIM_RANDOM_KEY]: "soon" }))).toBe(Math.random);
  });
});
