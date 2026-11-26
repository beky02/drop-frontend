// F04e A1 and A7: the join's key against schedules the screen tests can't hold (a token that waits, a tap after Back
// while an earlier send is out, a reload whose first read fails). From the join fuzzer's rules (F04c probe-fuzz).
// Fake timers (F20d) that also follow real time, so `waitFor` still polls and TanStack still delivers its results;
// each wait the tests used to sleep through is a jump of the fake clock.
import { createApiClient, meQuery, newIdempotencyKey, toProblem, type Schemas } from "@drop/api";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Session, SessionSnapshot } from "../../lib/session";
import { memoryStorage } from "../../test/app";
import { createJoinKeys } from "./join-key";
import { useJoin } from "./use-join";

const USER = "a0000000-0000-4000-8000-000000000042";
const DROP = "d0000000-0000-4000-8000-000000055000";
const KEY_NAME = `drop.join.${USER}.${DROP}`;
const SENT_NAME = `drop.join.sent.${USER}.${DROP}`;

// The fake clock also follows real time, a millisecond at a time, so TanStack's `setTimeout(0)` isn't held back.
beforeEach(() => void vi.useFakeTimers({ shouldAdvanceTime: true, advanceTimeDelta: 1 }));
afterEach(() => void vi.useRealTimers());
/**
 * Lets `ms` of the app's time go by in one jump (its timers fire, and what they start runs). One jump is enough here:
 * no MSW, every answer is the test's own.
 */
const jump = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

const joined = () =>
  Response.json(
    {
      dropId: DROP,
      entryFeeSantim: 1000,
      balanceAfterSantim: 7500,
      registeredAt: "2026-11-25T10:00:00.000Z",
    } satisfies Schemas["JoinResult"],
    { status: 201 },
  );
const refused = (status: number, code: string, headers: Record<string, string> = {}) =>
  Response.json(
    { type: `https://drop.et/problems/${code.toLowerCase()}`, title: code, status, code },
    { status, headers: { "Content-Type": "application/problem+json", ...headers } },
  );

interface Out {
  key: string;
  answer(response: Response | "offline"): void;
}

/**
 * One page: its API client (every request held until the test answers it), the join's store and a query client.
 * `null`: a tab with no storage at all.
 */
function page(storage: Storage | null = memoryStorage()) {
  const sent: Out[] = [];
  let token: Promise<void> | null = null;
  let giveToken = () => {};
  let tokenAsks = 0;
  const api = createApiClient({
    baseUrl: "https://api.test/v1",
    getToken: async () => {
      tokenAsks += 1;
      if (token) await token;
      return "token";
    },
    fetch: (request) =>
      new Promise<Response>((resolve, reject) => {
        sent.push({
          key: request.headers.get("Idempotency-Key")!,
          answer: (response) =>
            response === "offline" ? reject(new TypeError("offline")) : resolve(response),
        });
      }),
  });
  const keys = createJoinKeys(() => storage ?? undefined);
  const snapshot: SessionSnapshot = { status: "signed-in", consentRequired: false, identity: 0 };
  const session = { getSnapshot: () => snapshot, subscribe: () => () => {} } satisfies Pick<
    Session,
    "getSnapshot" | "subscribe"
  > as unknown as Session;
  const client = new QueryClient({ defaultOptions: { mutations: { networkMode: "always" } } });
  client.setQueryData(meQuery(api).queryKey, { userId: USER } as never);
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client }, children);
  return {
    sent,
    client,
    keys: keys.of(USER),
    /** The detail screen's join; unmount it for Back. */
    open: () => renderHook(() => useJoin(DROP, { api, keys, session }), { wrapper }),
    holdToken: () => {
      token = new Promise<void>((resolve) => (giveToken = resolve));
    },
    giveToken: () => {
      token = null;
      giveToken();
    },
    answer: async (index: number, response: Response | "offline") => {
      sent[index]!.answer(response);
      await jump(5);
    },
    /** The token was asked for this many times in all: the last send waits for it, and hasn't left. */
    asked: (times: number) => waitFor(() => expect(tokenAsks).toBe(times)),
    /** Lets what a tap started run (A1: it stops before any token is asked for). */
    flush: () => jump(5),
  };
}

describe("the join's key on schedules the screens can't hold (F04e A7: the join fuzzer's rules)", () => {
  it("a key its own 201 ended stays ended when a send that waited for its token leaves after it (A7)", async () => {
    const app = page();
    const first = app.open();
    act(() => first.result.current.join());
    await waitFor(() => expect(app.sent).toHaveLength(1));
    const key = app.sent[0]!.key;
    first.unmount(); // Back, with the join out
    app.holdToken();
    const second = app.open();
    act(() => second.result.current.join()); // the kept key, waiting for its token
    await app.asked(2);
    await app.answer(0, joined());
    expect(app.keys.get(DROP)).toBeNull();

    app.giveToken();
    await waitFor(() => expect(app.sent).toHaveLength(2));
    expect(app.sent[1]!.key).toBe(key); // it can only replay the stored 201
    await app.answer(1, "offline");
    await waitFor(() => expect(app.sent).toHaveLength(3)); // a lost answer is sent once more
    await app.answer(2, "offline");
    await waitFor(() => expect(app.client.isMutating()).toBe(0));
    expect(app.keys.get(DROP)).toBeNull();
    expect(app.keys.openSends(DROP)).toEqual([]);
  });

  it("a tap after another screen's 201 ended its key never writes that key back (A7)", async () => {
    const app = page();
    const first = app.open();
    act(() => first.result.current.join());
    await waitFor(() => expect(app.sent).toHaveLength(1));
    first.unmount();
    const second = app.open();
    act(() => second.result.current.join()); // the kept key again
    await waitFor(() => expect(app.sent).toHaveLength(2));
    await app.answer(1, "offline");
    await waitFor(() => expect(app.sent).toHaveLength(3));
    await app.answer(2, "offline"); // this screen's join is unknown, with that key
    await app.answer(0, joined()); // the first screen's send was in
    expect(app.keys.get(DROP)).toBeNull();

    act(() => second.result.current.join()); // the same action: it can only replay the 201
    await waitFor(() => expect(app.sent).toHaveLength(4));
    expect(app.sent[3]!.key).toBe(app.sent[0]!.key);
    await app.answer(3, "offline");
    await waitFor(() => expect(app.sent).toHaveLength(5));
    await app.answer(4, "offline");
    await waitFor(() => expect(app.client.isMutating()).toBe(0));
    expect(app.keys.get(DROP)).toBeNull();
  });

  it("a send waiting for its token keeps the key when another send is refused meanwhile (A7)", async () => {
    const app = page();
    const first = app.open();
    act(() => first.result.current.join());
    await waitFor(() => expect(app.sent).toHaveLength(1));
    first.unmount();
    app.holdToken();
    const second = app.open();
    act(() => second.result.current.join());
    await app.asked(2);
    await app.answer(0, refused(409, "JOIN_CLOSED")); // definitive for that send, not for the one waiting
    await waitFor(() => expect(app.client.isMutating()).toBe(1));
    second.unmount();
    const third = app.open();
    act(() => third.result.current.join());
    await app.asked(3);

    app.giveToken();
    await waitFor(() => expect(app.sent).toHaveLength(3));
    const [key] = app.sent.map((out) => out.key);
    expect(app.sent.map((out) => out.key)).toEqual([key, key, key]);
  });

  it("a join waiting out a 429's Retry-After keeps its key when another send is refused meanwhile (A7, review Q1/M1)", async () => {
    const app = page();
    const first = app.open();
    act(() => first.result.current.join());
    await waitFor(() => expect(app.sent).toHaveLength(1));
    await app.answer(0, refused(429, "RATE_LIMITED", { "Retry-After": "1" })); // resent by itself in 1 s
    const resendAt = Date.now() + 1000;
    first.unmount();
    // Jumps, not `waitFor`, up to the Retry-After: its real-time polling would move the clock toward the resend.
    const second = app.open();
    act(() => second.result.current.join());
    await app.flush();
    expect(app.sent).toHaveLength(2);
    await app.answer(1, refused(409, "JOIN_CLOSED")); // definitive for that send, not for the one waiting
    act(() => second.result.current.join());
    await app.flush();
    expect(app.sent).toHaveLength(3);
    const left = resendAt - Date.now();
    expect(left).toBeGreaterThan(50); // else this run was too slow to tell before from after
    await jump(left - 50);
    expect(app.sent).toHaveLength(3); // the first still waits out its Retry-After
    await jump(100);
    expect(app.sent).toHaveLength(4); // the first's resend, by its Retry-After
    const [key] = app.sent.map((out) => out.key);
    expect(app.sent.map((out) => out.key)).toEqual([key, key, key, key]);
  });

  it("a 403 for a send that left after its key's 201 reads as unknown, never refused (A7)", async () => {
    const app = page();
    const first = app.open();
    act(() => first.result.current.join());
    await waitFor(() => expect(app.sent).toHaveLength(1));
    first.unmount();
    app.holdToken();
    const second = app.open();
    let seen: Error | undefined;
    act(() => second.result.current.join({ onError: (error) => (seen = error) }));
    await app.asked(2);
    await app.answer(0, joined()); // the user is in, and was charged

    app.giveToken();
    await waitFor(() => expect(app.sent).toHaveLength(2));
    await app.answer(1, refused(403, "FORBIDDEN"));
    await waitFor(() => expect(seen).toBeDefined());
    expect(toProblem(seen).code).toBe("UNKNOWN");
  });
});

describe("a kept key that storage can't read (F04e A1)", () => {
  it("a tab with no storage at all still joins, from memory, with one key for every resend (A1, review M3)", async () => {
    const app = page(null);
    const screen = app.open();
    act(() => screen.result.current.join());
    await waitFor(() => expect(app.sent).toHaveLength(1));
    await app.answer(0, "offline");
    await waitFor(() => expect(app.sent).toHaveLength(2));
    expect(app.sent[1]!.key).toBe(app.sent[0]!.key);
  });

  it("after a reload, a kept key that can't be read is never replaced: nothing leaves until it can be read, then it is sent (A1)", async () => {
    const storage = memoryStorage();
    const key = newIdempotencyKey();
    createJoinKeys(() => storage)
      .of(USER)
      .markSent(DROP, key, "older"); // before the reload: it may have charged
    const getItem = storage.getItem.bind(storage);
    let failing = true;
    storage.getItem = (name) => {
      if (failing) throw new DOMException("denied", "SecurityError");
      return getItem(name);
    };
    const app = page(storage); // the reload
    const screen = app.open();
    let seen: Error | undefined;
    act(() => screen.result.current.join({ onError: (error) => (seen = error) }));
    await app.flush();
    expect(app.sent).toHaveLength(0);
    await waitFor(() => expect(seen).toBeDefined());
    expect(toProblem(seen).code).toBe("UNKNOWN"); // "couldn't confirm", never a refusal
    expect(getItem(KEY_NAME)).toBe(key);
    expect(getItem(SENT_NAME)).toBe("older");

    failing = false;
    act(() => screen.result.current.retry()); // Try again
    await waitFor(() => expect(app.sent).toHaveLength(1));
    expect(app.sent[0]!.key).toBe(key);
    expect(getItem(KEY_NAME)).toBe(key);
  });
});
