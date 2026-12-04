// F33a: the previous identity's data leaves the cache on a hand-over, also when that first try fails (F04f SEC3).
import { ApiError, queryKeys } from "@drop/api";
import { InfiniteQueryObserver, QueryClient, QueryObserver } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { session as appSession } from "./api";
import {
  RETURN_AFTER_MS,
  createAppQueryClient,
  forgetPreviousUser,
  returnRule,
} from "./query-client";
import type { SessionSnapshot } from "./session";

/** A session that publishes what the test says, as the real one does: a listener's throw doesn't reach the caller. */
function fakeSession() {
  let snapshot: SessionSnapshot = { status: "signed-in", consentRequired: false, identity: 0 };
  const listeners = new Set<() => void>();
  return {
    getSnapshot: () => snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    publish(next: Partial<SessionSnapshot>) {
      snapshot = { ...snapshot, ...next };
      for (const listener of listeners) {
        try {
          listener();
        } catch {
          // the real session logs it and carries on
        }
      }
    },
  };
}

afterEach(() => vi.restoreAllMocks());

describe("forgetPreviousUser", () => {
  it("a hand-over removes the previous user's data, and nobody's public data", () => {
    const queryClient = new QueryClient();
    const session = fakeSession();
    queryClient.setQueryData(queryKeys.wallet, { balanceSantim: 120_000 });
    queryClient.setQueryData(queryKeys.config, { flags: {} });
    const stop = forgetPreviousUser(queryClient, session);
    session.publish({ status: "anonymous", identity: 1 });
    expect(queryClient.getQueryData(queryKeys.wallet)).toBeUndefined();
    expect(queryClient.getQueryData(queryKeys.config)).toEqual({ flags: {} });
    stop();
  });

  it("a hand-over whose clearing failed is tried again on the next change, not taken as done (SEC3)", () => {
    const queryClient = new QueryClient();
    const session = fakeSession();
    queryClient.setQueryData(queryKeys.wallet, { balanceSantim: 120_000 });
    const stop = forgetPreviousUser(queryClient, session);
    vi.spyOn(queryClient.getQueryCache(), "findAll").mockImplementationOnce(() => {
      throw new Error("a cache bug");
    });
    session.publish({ status: "anonymous", identity: 1 });
    expect(queryClient.getQueryData(queryKeys.wallet)).toEqual({ balanceSantim: 120_000 });
    session.publish({ consentRequired: true }); // the same identity: the next change all the same
    expect(queryClient.getQueryData(queryKeys.wallet)).toBeUndefined();
    stop();
  });
});

describe("the return rule (F57b): a return counts only after 30 s away", () => {
  function page() {
    let state: "hidden" | "visible" = "visible";
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state });
    return (next: "hidden" | "visible") => {
      state = next;
      window.dispatchEvent(new Event("visibilitychange"));
    };
  }
  afterEach(() => {
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => "visible",
    });
  });

  it("hidden under 30 s: nothing on return; 30 s or more: one focus, as TanStack's own listener gives", () => {
    let nowMs = 0;
    const onFocus = vi.fn();
    const onShortReturn = vi.fn();
    const show = page();
    const stop = returnRule(() => nowMs, onShortReturn)(onFocus)!;
    show("hidden");
    nowMs += RETURN_AFTER_MS - 1;
    show("visible");
    expect(onFocus).not.toHaveBeenCalled();
    expect(onShortReturn).toHaveBeenCalledTimes(1); // what paused while hidden goes on (review L1)
    show("hidden");
    nowMs += RETURN_AFTER_MS;
    show("visible");
    expect(onFocus).toHaveBeenCalledTimes(1);
    expect(onFocus).toHaveBeenCalledWith(); // no argument: TanStack reads the page's visibility itself
    show("visible"); // shown again without having been hidden: not a return
    expect(onFocus).toHaveBeenCalledTimes(1);
    stop();
  });
});

describe("a retry paused while hidden resumes on any return (F57b review L1)", () => {
  function visibility(state: "hidden" | "visible") {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state });
    window.dispatchEvent(new Event("visibilitychange"));
  }
  afterEach(() => {
    visibility("visible");
    vi.useRealTimers();
  });

  it("a query and a mutation whose retry fell due while the page was hidden go on after a 10 s return, with no focus refetch", async () => {
    vi.useFakeTimers();
    const client = createAppQueryClient(appSession);
    const lost = () => new ApiError({ code: "NETWORK" } as never);
    let reads = 0;
    const observer = new QueryObserver(client, {
      queryKey: ["probe"],
      queryFn: async () => {
        reads += 1;
        if (reads === 1) throw lost();
        return "read";
      },
      retryDelay: 0,
    });
    const stop = observer.subscribe(() => {});
    let sends = 0;
    const mutation = client.getMutationCache().build(client, {
      mutationFn: async () => {
        sends += 1;
        if (sends === 1) throw lost();
        return "sent";
      },
      retry: 1,
      retryDelay: 0,
    });
    visibility("hidden"); // the screen locks before the answers come
    const sent = mutation.execute(undefined);
    await vi.advanceTimersByTimeAsync(100);
    expect(observer.getCurrentResult().fetchStatus).toBe("paused");
    expect(mutation.state.isPaused).toBe(true);
    await vi.advanceTimersByTimeAsync(10_000);
    visibility("visible"); // back under 30 s: no focus refetch, but what paused goes on
    await vi.advanceTimersByTimeAsync(100);
    expect(observer.getCurrentResult().data).toBe("read");
    await expect(sent).resolves.toBe("sent");
    expect([reads, sends]).toEqual([2, 2]);
    stop();
  });
});

describe("/config marked stale when the server says the app's view is out of date (F57b)", () => {
  it.each(["FLAG_OFF", "CONSENT_REQUIRED"] as const)(
    "a %s answer marks it for its next reader",
    async (code) => {
      const client = createAppQueryClient(appSession);
      client.setQueryData(queryKeys.config, { cached: true });
      await client
        .getMutationCache()
        .build(client, {
          mutationFn: () => Promise.reject(new ApiError({ code } as never)),
        })
        .execute(undefined)
        .catch(() => undefined);
      expect(client.getQueryState(queryKeys.config)?.isInvalidated).toBe(true);
    },
  );

  it("another refusal leaves it", async () => {
    const client = createAppQueryClient(appSession);
    client.setQueryData(queryKeys.config, { cached: true });
    await client
      .getMutationCache()
      .build(client, {
        mutationFn: () => Promise.reject(new ApiError({ code: "JOIN_CLOSED" } as never)),
      })
      .execute(undefined)
      .catch(() => undefined);
    expect(client.getQueryState(queryKeys.config)?.isInvalidated).toBe(false);
  });
});

// F66b item 9: a drop's start and status change; another read that shows them differently marks the drop's own read
// stale for its next reader — never written (a list's answer may be the older one) and never read by itself.
describe("a cached drop against another read's start and status (F66b item 9)", () => {
  const ID = "d0000000-0000-4000-8000-0000000a1700";
  const OLD = "2026-12-04T12:00:00Z";
  const NEW = "2026-12-04T14:00:00Z";
  const cached = (client: QueryClient, status = "SCHEDULED", startAt = OLD) =>
    client.setQueryData(queryKeys.drop(ID), { id: ID, status, startAt, product: { name: "LG" } });
  const stale = (client: QueryClient) => client.getQueryState(queryKeys.drop(ID))?.isInvalidated;
  const read = (client: QueryClient, queryKey: readonly unknown[], data: unknown) =>
    client.fetchQuery({ queryKey, queryFn: () => Promise.resolve(data) });

  it("a list that shows a new start marks it stale; its data stays the drop's own, the user's /me in it untouched", async () => {
    const client = createAppQueryClient(appSession);
    cached(client);
    client.setQueryData(queryKeys.dropMe(ID), { isRegistered: true });
    await read(client, queryKeys.drops("upcoming"), {
      items: [{ id: ID, status: "SCHEDULED", startAt: NEW }],
      nextCursor: null,
    });
    expect(stale(client)).toBe(true);
    expect(client.getQueryData<{ startAt: string }>(queryKeys.drop(ID))?.startAt).toBe(OLD);
    // The user's own state in the drop has its own rules (F57's throttle): not marked here (review Q3).
    expect(client.getQueryState(queryKeys.dropMe(ID))?.isInvalidated).toBe(false);
  });

  it("only the drop lists and My drops are compared: another read whose answer looks alike, or a row with no drop, does nothing (review Q2)", async () => {
    const client = createAppQueryClient(appSession);
    cached(client);
    await read(client, ["notifications", "all"], {
      items: [{ id: ID, status: "LIVE", startAt: NEW }, null],
      nextCursor: null,
    });
    await read(client, queryKeys.drops("live"), { items: [null, { id: 7 }], nextCursor: null });
    expect(stale(client)).toBe(false);
  });

  it("My drops' row with another status, and an infinite read's page, mark it too", async () => {
    const rows = createAppQueryClient(appSession);
    cached(rows);
    await read(rows, queryKeys.myDrops("active"), {
      items: [{ dropId: ID, status: "LIVE", startAt: OLD }],
      nextCursor: null,
    });
    expect(stale(rows)).toBe(true);

    const pages = createAppQueryClient(appSession);
    cached(pages);
    await read(pages, queryKeys.myDropsPages("finished"), {
      pages: [{ items: [{ dropId: ID, status: "CANCELLED", startAt: OLD }], nextCursor: null }],
      pageParams: [null],
    });
    expect(stale(pages)).toBe(true);
  });

  it("the same start and status (the same instant written another way), another drop, or none cached: nothing", async () => {
    const client = createAppQueryClient(appSession);
    cached(client);
    await read(client, queryKeys.drops("upcoming"), {
      items: [
        { id: ID, status: "SCHEDULED", startAt: "2026-12-04T12:00:00.000Z" },
        { id: "d0000000-0000-4000-8000-000000055000", status: "LIVE", startAt: NEW },
      ],
      nextCursor: null,
    });
    expect(stale(client)).toBe(false);

    const empty = createAppQueryClient(appSession);
    await read(empty, queryKeys.drops("live"), {
      items: [{ id: ID, status: "LIVE", startAt: NEW }],
      nextCursor: null,
    });
    expect(empty.getQueryState(queryKeys.drop(ID))).toBeUndefined();
  });
});

describe("My drops' first page, one answer for both keys (F75b: staging read it twice in 6 s)", () => {
  const row = (dropId: string) => ({ dropId, status: "LIVE", startAt: "2026-12-04T12:00:00Z" });
  const page = (ids: string[], nextCursor: string | null) => ({
    items: ids.map(row),
    nextCursor,
    readAtServerMs: 1,
  });
  const pagesOptions = (answers: Record<string, ReturnType<typeof page>>) => ({
    queryKey: queryKeys.myDropsPages("active"),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }: { pageParam: string | null }) =>
      Promise.resolve(answers[pageParam ?? "first"]!),
    getNextPageParam: (last: { nextCursor: string | null }) => last.nextCursor ?? undefined,
  });

  it("My drops' pages answering write their first page into Home's key, marked or not: its next reader reads nothing", async () => {
    const client = createAppQueryClient(appSession);
    client.setQueryData(queryKeys.myDrops("active"), page(["old"], null), { updatedAt: 1 });
    // A bid marked both (myDropsRoot); My drops' page reads its pages first (the room's Back without history).
    await client.invalidateQueries({ queryKey: queryKeys.myDropsRoot, refetchType: "none" });
    const first = page(["a", "b"], "c1");
    await client.fetchInfiniteQuery(pagesOptions({ first }));
    const home = client.getQueryState(queryKeys.myDrops("active"))!;
    expect(home.data).toEqual(first);
    expect(home.isInvalidated).toBe(false);
    expect(Date.now() - home.dataUpdatedAt).toBeLessThan(1_000);
  });

  it("a next page doesn't: the first page it shows was read earlier", async () => {
    const client = createAppQueryClient(appSession);
    const first = page(["a"], "c1");
    const observer = new InfiniteQueryObserver(
      client,
      pagesOptions({ first, c1: page(["z"], null) }),
    );
    const stop = observer.subscribe(() => {});
    await vi.waitFor(() => expect(observer.getCurrentResult().data?.pages).toHaveLength(1));
    client.setQueryData(queryKeys.myDrops("active"), page(["newer"], null));
    await observer.fetchNextPage();
    expect(observer.getCurrentResult().data?.pages).toHaveLength(2);
    expect(client.getQueryData(queryKeys.myDrops("active"))).toEqual(page(["newer"], null));
    stop();
  });

  it("Home's key answering leaves My drops' pages alone (they may show more than the first)", async () => {
    const client = createAppQueryClient(appSession);
    const pages = { pages: [page(["a"], "c1"), page(["z"], null)], pageParams: [null, "c1"] };
    client.setQueryData(queryKeys.myDropsPages("active"), pages);
    await client.fetchQuery({
      queryKey: queryKeys.myDrops("active"),
      queryFn: () => Promise.resolve(page(["b"], null)),
    });
    expect(client.getQueryData(queryKeys.myDropsPages("active"))).toEqual(pages);
  });
});
