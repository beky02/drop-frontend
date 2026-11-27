// F28a AC4 (money): the bid's send on a slow answer, with fake timers and the ceiling from a `/config` fixture —
// "Placing bid…" until the decision ceiling + 1 s, then "Still checking" exactly then, with the one resend on the same
// key; a double tap sends one bid; locked until an answer; "not charged" (a refusal) only on a 409, never after a lost
// answer (O26).
import { FIXTURE_IDS } from "@drop/api/mocks";
import { setupMockServer } from "@drop/api/mocks/node";
import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { createAppQueryClient } from "../../lib/query-client";
import { bootApp } from "../../test/app";
import { useBid } from "./use-bid";

const mock = setupMockServer();
beforeAll(() => mock.listen());
afterEach(() => {
  vi.useRealTimers();
  mock.reset();
});
afterAll(() => mock.close());

const galaxy = FIXTURE_IDS.galaxy;
const CEILING_MS = 2000;
const never = new Promise<void>(() => {});

async function openBid({ hold = false }: { hold?: boolean } = {}) {
  mock.db.config.bid.decisionCeilingMs = CEILING_MS;
  const app = bootApp({ delay: (path) => (hold && path.endsWith("/bids") ? never : undefined) });
  await act(() => app.session.start());
  const client = createAppQueryClient(app.session);
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client }, children);
  const view = renderHook(() => useBid(galaxy, { api: app.api, session: app.session }), {
    wrapper,
  });
  // The ceiling comes from the server's /config, not the bundled copy.
  await waitFor(() => expect(mock.log.some((entry) => entry.op === "GET /config")).toBe(true));
  await waitFor(() => expect(client.isFetching()).toBe(0));
  return { app, client, ...view };
}

const bidsSent = (app: ReturnType<typeof bootApp>) =>
  app.sent.filter((request) => request.path.endsWith("/bids"));
const keyOf = (request: { headers: string }) =>
  /idempotency-key: (\S+)/i.exec(request.headers)?.[1] ?? null;
const run = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

describe("useBid, the decision ceiling (F28a AC4)", () => {
  it("'Placing' until the ceiling + 1 s, 'Still checking' exactly then, the resend on the same key, locked throughout", async () => {
    const { app, result } = await openBid({ hold: true });
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date", "performance"] });
    act(() => result.current.bid({ expectedBidNumber: 5 }));
    await run(0);
    expect(result.current.pending).toBe(true);
    expect(result.current.checking).toBe(false);
    await run(CEILING_MS + 999);
    expect(result.current.checking).toBe(false);
    expect(bidsSent(app)).toHaveLength(1);
    await run(1);
    expect(result.current.checking).toBe(true);
    expect(result.current.pending).toBe(true);
    await run(50);
    const sent = bidsSent(app);
    expect(sent).toHaveLength(2);
    expect(keyOf(sent[1]!)).toBe(keyOf(sent[0]!));
  });

  it("no answer by the end of the tap's window: unknown — never 'not charged' after a lost answer", async () => {
    const { result } = await openBid({ hold: true });
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date", "performance"] });
    act(() => result.current.bid({ expectedBidNumber: 5 }));
    await run(16_000);
    expect(result.current.pending).toBe(false);
    expect(result.current.checking).toBe(false);
    expect(result.current.last?.answer.kind).toBe("unknown");
  });

  it("a double tap sends one bid with one key", async () => {
    const { app, result } = await openBid({ hold: true });
    act(() => {
      result.current.bid({ expectedBidNumber: 5 });
      result.current.bid({ expectedBidNumber: 5 });
    });
    await waitFor(() => expect(bidsSent(app)).toHaveLength(1));
    act(() => result.current.bid({ expectedBidNumber: 5 }));
    expect(bidsSent(app)).toHaveLength(1);
  });

  it("a definite 409 refusal: a refusal answer (not charged), never 'unknown'", async () => {
    const { result } = await openBid();
    mock.use("bid:FEE_CHANGED");
    act(() => result.current.bid({ expectedBidNumber: 5 }));
    await waitFor(() => expect(result.current.pending).toBe(false));
    expect(result.current.last?.answer.kind).toBe("feeChanged");
    expect(result.current.checking).toBe(false);
  });

  it("an answer before the ceiling: placed, never 'Still checking'; the next tap sends again", async () => {
    const { app, result } = await openBid();
    act(() => result.current.bid({ expectedBidNumber: 5 }));
    await waitFor(() => expect(result.current.last?.answer.kind).toBe("placed"));
    expect(result.current.checking).toBe(false);
    act(() => result.current.bid({ expectedBidNumber: 6 }));
    await waitFor(() => expect(bidsSent(app)).toHaveLength(2));
    expect(keyOf(bidsSent(app)[1]!)).not.toBe(keyOf(bidsSent(app)[0]!));
  });
});
