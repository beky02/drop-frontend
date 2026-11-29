// F33a: the previous identity's data leaves the cache on a hand-over, also when that first try fails (F04f SEC3).
import { queryKeys } from "@drop/api";
import { QueryClient } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { forgetPreviousUser } from "./query-client";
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
