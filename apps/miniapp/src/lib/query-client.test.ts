// F33a: the previous identity's data leaves the cache on a hand-over, also when that first try fails (F04f SEC3).
import { ApiError, queryKeys } from "@drop/api";
import { QueryClient, QueryObserver } from "@tanstack/react-query";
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
