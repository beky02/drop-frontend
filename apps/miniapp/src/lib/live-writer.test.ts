// F75 R1: the writer is its own chunk, loaded once the live store starts. A chunk that won't load (the phone went
// offline since) must never leave an old balance on screen for good: the numbers are marked stale instead, as before F75,
// and the next write tries the chunk again.
import { queryKeys } from "@drop/api";
import { QueryClient } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
  vi.doUnmock("./user-numbers");
  vi.resetModules();
});

it("F75 R1: the writer's chunk won't load: wallet and drop/me marked stale, nothing written; the next write tries again and writes", async () => {
  let fail = true;
  vi.doMock("./user-numbers", async (importOriginal) => {
    if (fail) throw new Error("Failed to load chunk");
    return importOriginal();
  });
  const { appLiveCallbacks } = await import("./live");
  const queryClient = new QueryClient();
  queryClient.setQueryData(queryKeys.wallet, { balanceSantim: 8_500 });
  queryClient.setQueryData(queryKeys.dropMe("d1"), { bidsUsed: 4, bids: [1, 2, 3, 4] });
  const { write, warm } = appLiveCallbacks(queryClient);
  warm();
  write("d1", { balanceSantim: 7_500, bidsUsed: 4 });
  await vi.waitFor(() => {
    expect(queryClient.getQueryState(queryKeys.wallet)?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(queryKeys.dropMe("d1"))?.isInvalidated).toBe(true);
  });
  expect(queryClient.getQueryData(queryKeys.wallet)).toEqual({ balanceSantim: 8_500 });

  fail = false; // back online
  vi.resetModules();
  write("d1", { balanceSantim: 6_500 });
  await vi.waitFor(() =>
    expect(queryClient.getQueryData(queryKeys.wallet)).toEqual({ balanceSantim: 6_500 }),
  );
});

it("F76: the refetch rule is in the writer's chunk too: when it won't load, the user's drop/me, wallet and My drops are read again; back online, the rule decides (a `you` reads nothing)", async () => {
  let fail = true;
  vi.doMock("./user-numbers", async (importOriginal) => {
    if (fail) throw new Error("Failed to load chunk");
    return importOriginal();
  });
  const { appLiveCallbacks } = await import("./live");
  const queryClient = new QueryClient();
  const invalidate = vi.spyOn(queryClient, "invalidateQueries");
  const { refetch } = appLiveCallbacks(queryClient);
  refetch("d1", "noYou");
  await vi.waitFor(() =>
    expect(invalidate.mock.calls.map(([filters]) => filters?.queryKey)).toEqual([
      queryKeys.dropMe("d1"),
      queryKeys.wallet,
      queryKeys.myDropsRoot,
    ]),
  );
  // Read again where shown (no `refetchType: "none"`): the server's balance comes back after a 201 whose write fell back.
  expect(invalidate.mock.calls.every(([filters]) => filters?.refetchType === undefined)).toBe(true);

  fail = false; // back online
  vi.resetModules();
  invalidate.mockClear();
  refetch("d1", "you");
  refetch("d1", "closed");
  await vi.waitFor(() =>
    expect(invalidate.mock.calls.map(([filters]) => filters?.queryKey)).toEqual([
      queryKeys.myDropsRoot,
    ]),
  );
});
