// F32a AC 3: the bell follows the server without a socket. The Me query (`meQuery`, as the shell reads it, with
// `staleTime: Infinity`) is read again on each return to the app and every 60 s while signed in, never while signed out,
// and after a read call (H3's `useMarkRead`).
import { ME_REFETCH_MS, createApiClient, meQuery, queryKeys } from "@drop/api";
import { createMockApi, MOCK_BASE_URL } from "@drop/api/mocks";
import { QueryClient, QueryClientProvider, focusManager, useQuery } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

let mock: ReturnType<typeof createMockApi>;
const run = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const meReads = () => mock.log.filter((entry) => entry.op === "GET /me").length;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(Date.UTC(2026, 10, 28, 9, 0, 0));
  mock = createMockApi();
});
afterEach(() => {
  focusManager.setFocused(undefined);
  vi.useRealTimers();
});

function mount(signedIn: boolean) {
  const api = createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => "t", fetch: mock.fetch });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  // The shell's read (use-shell-data.ts): enabled while signed in, never stale on its own.
  const hook = renderHook(
    () => useQuery({ ...meQuery(api), enabled: signedIn, staleTime: Infinity }),
    { wrapper },
  );
  return { ...hook, client };
}

describe("the Me query's refetch (F32a AC 3)", () => {
  it("reads /me again every 60 s while signed in", async () => {
    mount(true);
    await run(100);
    expect(meReads()).toBe(1);
    await run(ME_REFETCH_MS);
    expect(meReads()).toBe(2);
    await run(ME_REFETCH_MS);
    expect(meReads()).toBe(3);
  });

  it("reads it again on each return to the app, though the shell's copy never goes stale", async () => {
    mount(true);
    await run(100);
    act(() => focusManager.setFocused(false));
    act(() => focusManager.setFocused(true));
    await run(100);
    expect(meReads()).toBe(2);
  });

  it("never while signed out: no read at mount, on focus or after a minute", async () => {
    mount(false);
    await run(100);
    act(() => focusManager.setFocused(false));
    act(() => focusManager.setFocused(true));
    await run(2 * ME_REFETCH_MS);
    expect(meReads()).toBe(0);
  });

  it("after a read call: H3 invalidates it, and the bell's count is the server's", async () => {
    const { result, client } = mount(true);
    await run(100);
    expect(result.current.data?.unreadNotifications).toBe(2);
    for (const notice of mock.db.notifications) notice.readAt ??= new Date().toISOString();
    await act(() => client.invalidateQueries({ queryKey: queryKeys.me }));
    await run(100);
    expect(meReads()).toBe(2);
    expect(result.current.data?.unreadNotifications).toBe(0);
  });
});
