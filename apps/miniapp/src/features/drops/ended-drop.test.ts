// F75b: a card's drop that ended (its socket, or its own cache) makes the lists out of date: marked at once, read after a
// random 0–10 s if still shown and still out of date, once per drop.
import { queryKeys } from "@drop/api";
import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LISTS_AGAIN_SPREAD_MS, endedInCache, listsAgainAfterEnd } from "./ended-drop";

const ID = "e0000000-0000-4000-8000-000000000001";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function listsOnScreen() {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: 60_000 } } });
  const reads = { live: 0, upcoming: 0 };
  const stops = (["live", "upcoming"] as const).map((tab) =>
    new QueryObserver(client, {
      queryKey: queryKeys.drops(tab),
      queryFn: () => {
        reads[tab] += 1;
        return { items: [], nextCursor: null };
      },
    }).subscribe(() => {}),
  );
  return { client, reads, stop: () => stops.forEach((stop) => stop()) };
}

describe("listsAgainAfterEnd (F75b)", () => {
  it("marks both lists at once and reads the shown ones after the random wait, not in the close's second", async () => {
    const { client, reads, stop } = listsOnScreen();
    await vi.advanceTimersByTimeAsync(0);
    expect(reads).toEqual({ live: 1, upcoming: 1 });
    listsAgainAfterEnd(client, ID, () => 0.5);
    expect(client.getQueryState(queryKeys.drops("live"))?.isInvalidated).toBe(true);
    await vi.advanceTimersByTimeAsync(LISTS_AGAIN_SPREAD_MS / 2 - 1);
    expect(reads).toEqual({ live: 1, upcoming: 1 });
    await vi.advanceTimersByTimeAsync(1);
    expect(reads).toEqual({ live: 2, upcoming: 2 });
    stop();
  });

  it("once per drop however many cards show it, and a list read meanwhile isn't read again", async () => {
    const { client, reads, stop } = listsOnScreen();
    await vi.advanceTimersByTimeAsync(0);
    listsAgainAfterEnd(client, ID, () => 0.9);
    listsAgainAfterEnd(client, ID, () => 0.1); // Your drops' row for the same drop
    await client.refetchQueries({ queryKey: queryKeys.drops("live") }); // a screen read it meanwhile
    expect(reads).toEqual({ live: 2, upcoming: 1 });
    await vi.advanceTimersByTimeAsync(LISTS_AGAIN_SPREAD_MS);
    expect(reads).toEqual({ live: 2, upcoming: 2 });
    stop();
  });
});

describe("endedInCache (F75b)", () => {
  it("a status past the live phase ends it; LIVE, PAUSED, SCHEDULED or nothing cached doesn't", () => {
    const client = new QueryClient();
    expect(endedInCache(client, ID)).toBe(false);
    for (const status of ["SCHEDULED", "LIVE", "PAUSED"]) {
      client.setQueryData(queryKeys.drop(ID), { id: ID, status });
      expect(endedInCache(client, ID)).toBe(false);
    }
    for (const status of ["AWARDED", "NO_WINNER", "CANCELLED", "FULFILLED", "FORFEITED", "CLOSED"]) {
      client.setQueryData(queryKeys.drop(ID), { id: ID, status });
      expect(endedInCache(client, ID)).toBe(true);
    }
  });
});
