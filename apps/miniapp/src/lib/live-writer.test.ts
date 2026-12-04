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

const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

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
  await settle();
  write("d1", { balanceSantim: 7_500, bidsUsed: 4 });
  await settle();
  expect(queryClient.getQueryData(queryKeys.wallet)).toEqual({ balanceSantim: 8_500 });
  expect(queryClient.getQueryState(queryKeys.wallet)?.isInvalidated).toBe(true);
  expect(queryClient.getQueryState(queryKeys.dropMe("d1"))?.isInvalidated).toBe(true);

  fail = false; // back online
  vi.resetModules();
  write("d1", { balanceSantim: 6_500 });
  await settle();
  expect(queryClient.getQueryData(queryKeys.wallet)).toEqual({ balanceSantim: 6_500 });
});
