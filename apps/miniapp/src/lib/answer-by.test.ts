// F04d D4: one deadline for a money action's waits. A late answer is no answer, and a late request isn't sent.
import { MOCK_BASE_URL, createApiClient, unwrap } from "@drop/api";
import { setupMockServer } from "@drop/api/mocks/node";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { answerBy, deadlineIn, earliest, msLeft, passed } from "./answer-by";

const mock = setupMockServer();
beforeAll(() => mock.listen());
afterEach(() => mock.reset());
afterAll(() => mock.close());

const never = () => new Promise<never>(() => {});

describe("answerBy (F04d AC 3)", () => {
  it("an answer in time is the answer", async () => {
    expect(await answerBy(deadlineIn(1000), async () => 7)).toBe(7);
  });

  it("a failure in time is that failure", async () => {
    const error = new Error("refused");
    await expect(
      answerBy(deadlineIn(1000), async () => {
        throw error;
      }),
    ).rejects.toBe(error);
  });

  it("no answer by the deadline reads as NETWORK, and the request is aborted", async () => {
    let signal!: AbortSignal;
    const started = Date.now();
    await expect(
      answerBy(deadlineIn(40), (given) => {
        signal = given;
        return never();
      }),
    ).rejects.toMatchObject({ problem: { code: "NETWORK" } });
    expect(Date.now() - started).toBeLessThan(1000);
    expect(signal.aborted).toBe(true);
  });

  it("past the deadline nothing is started", async () => {
    const run = vi.fn(async () => 7);
    await expect(answerBy(deadlineIn(-1), run)).rejects.toMatchObject({
      problem: { code: "NETWORK" },
    });
    expect(run).not.toHaveBeenCalled();
  });

  it("a request still waiting for its token at the deadline is never sent", async () => {
    let giveToken!: (token: string) => void;
    const token = new Promise<string>((resolve) => (giveToken = resolve));
    const reached = vi.fn();
    const api = createApiClient({
      baseUrl: MOCK_BASE_URL,
      getToken: () => token,
      fetch: async (request) => {
        const response = await globalThis.fetch(request);
        reached();
        return response;
      },
    });
    await expect(
      answerBy(deadlineIn(40), (signal) => unwrap(api.GET("/wallet", { signal }))),
    ).rejects.toMatchObject({ problem: { code: "NETWORK" } });
    giveToken("t");
    await new Promise((resolve) => setTimeout(resolve, 80));
    expect(reached).not.toHaveBeenCalled();
    expect(mock.log).toEqual([]);
  });

  it("an answer in time leaves no timer behind", async () => {
    vi.useFakeTimers();
    try {
      await answerBy(deadlineIn(1000), async () => 7);
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });
});

// F27a AC 5 (F04f A4, review L1): a deadline ends when either clock says so. Moving the wall clock back can't stretch
// it (the monotonic clock still runs); a phone asleep can't either (the monotonic clock stands still in a WebView's
// suspend, the wall clock doesn't).
describe("deadlines on both clocks (F27a)", () => {
  it(
    "moving Date.now() back after the deadline was set doesn't stretch it",
    { timeout: 1000 },
    async () => {
      const deadline = deadlineIn(60);
      const wall = Date.now();
      const back = vi.spyOn(Date, "now").mockReturnValue(wall - 10 * 60_000); // 10 minutes back
      try {
        await expect(answerBy(deadline, () => never())).rejects.toMatchObject({
          problem: { code: "NETWORK" },
        });
      } finally {
        back.mockRestore();
      }
    },
  );

  it("a sleep (the wall clock moved on, the monotonic clock didn't) ends it, and nothing is started", async () => {
    const deadline = deadlineIn(15_000);
    expect(passed(deadline)).toBe(false);
    const asleep = vi.spyOn(Date, "now").mockReturnValue(Date.now() + 3 * 60_000);
    try {
      expect(passed(deadline)).toBe(true);
      expect(msLeft(deadline)).toBeLessThanOrEqual(0);
      const run = vi.fn(async () => 7);
      await expect(answerBy(deadline, run)).rejects.toMatchObject({ problem: { code: "NETWORK" } });
      expect(run).not.toHaveBeenCalled();
    } finally {
      asleep.mockRestore();
    }
  });

  it("msLeft is the nearer of the two clocks' answers", () => {
    const deadline = deadlineIn(1000);
    expect(msLeft(deadline)).toBeGreaterThan(900);
    expect(msLeft(deadline)).toBeLessThanOrEqual(1000);
  });

  it("earliest() is the sooner of two deadlines", () => {
    const soon = deadlineIn(10);
    const later = deadlineIn(10_000);
    expect(earliest(later, soon)).toBe(soon);
    expect(earliest(soon, later)).toBe(soon);
  });
});
