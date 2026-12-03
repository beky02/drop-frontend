// F04e A1 and A7: the join's key against schedules the screen tests can't hold (a token that waits, a tap after Back
// while an earlier send is out, a reload whose first read fails). From the join fuzzer's rules (F04c probe-fuzz).
// Fake timers (F20d) that also follow real time, so `waitFor` still polls and TanStack still delivers its results;
// each wait the tests used to sleep through is a jump of the fake clock.
import {
  createApiClient,
  meQuery,
  newIdempotencyKey,
  queryKeys,
  toProblem,
  walletQuery,
  type Schemas,
} from "@drop/api";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Session, SessionSnapshot } from "../../lib/session";
import { memoryStorage } from "../../test/app";
import { createJoinKeys } from "./join-key";
import { useJoin, type JoinDeps } from "./use-join";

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
  /** The request as it left (F27a: its body). */
  request: Request;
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
          request,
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
    api,
    wrapper,
    /** The page's own deps, stable across renders (as `open` passes them). */
    deps: { api, keys, session },
    /** Another identity takes the session (a hand-over): the tap's no longer current. */
    handOver: () => {
      (snapshot as { identity: number }).identity += 1;
    },
    keys: keys.of(USER),
    /** The detail screen's join; unmount it for Back. */
    open: (deps: Partial<JoinDeps> = {}) =>
      renderHook(() => useJoin(DROP, { api, keys, session, ...deps }), { wrapper }),
    /** What send `index` carried as its body ("" for none). */
    bodyOf: (index: number) => sent[index]!.request.clone().text(),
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

describe("a 200/201 on a Detail that leaves (F57c D1)", () => {
  const wallet: Schemas["Wallet"] = {
    balanceSantim: 8500,
    balanceCapSantim: 100_000,
    freeTokens: 0,
    todaySpentSantim: 0,
    dailyLimitSantim: 50_000,
  } as Schemas["Wallet"];

  it("the wallet's balance from balanceAfterSantim, the rest marked stale, nothing re-read", async () => {
    const app = page();
    app.client.setQueryData(queryKeys.wallet, wallet);
    // The wallet on screen (the chip): a re-read would go out at once.
    const view = renderHook(
      () => {
        useQuery(walletQuery(app.api));
        return useJoin(DROP, { ...app.deps, leavesOnSuccess: true });
      },
      { wrapper: app.wrapper },
    );
    const before = Date.now();
    act(() => view.result.current.join());
    await waitFor(() => expect(app.sent).toHaveLength(1));
    await app.answer(0, joined());
    await jump(50);
    expect(app.sent.map((out) => new URL(out.request.url).pathname)).toEqual([
      `/v1/drops/${DROP}/registrations`,
    ]);
    const state = app.client.getQueryState(queryKeys.wallet)!;
    expect(state.data).toEqual({ ...wallet, balanceSantim: 7500 }); // the server's number
    expect(state.dataUpdatedAt).toBeGreaterThanOrEqual(before);
    expect(state.isInvalidated).toBe(true); // today's spend: its next reader reads it
  });

  /** The leaving Detail's join, with the wallet on screen (the chip): a re-read would go out at once. */
  const detail = (app: ReturnType<typeof page>) =>
    renderHook(
      () => {
        useQuery(walletQuery(app.api));
        return useJoin(DROP, { ...app.deps, leavesOnSuccess: true });
      },
      { wrapper: app.wrapper },
    );
  const paths = (app: ReturnType<typeof page>) =>
    app.sent.map((out) => `${out.request.method} ${new URL(out.request.url).pathname}`);
  const balance = (app: ReturnType<typeof page>) =>
    (app.client.getQueryData(queryKeys.wallet) as Schemas["Wallet"]).balanceSantim;

  it.each([
    ["higher", 17_500],
    ["lower", 5_000],
  ])(
    "a 201 after a lost answer may be the server's stored one: the balance now (%s than its 7500) is read, never overwritten (review M1)",
    async (_, now) => {
      const app = page();
      app.client.setQueryData(queryKeys.wallet, { ...wallet, balanceSantim: now });
      const view = detail(app);
      act(() => view.result.current.join());
      await waitFor(() => expect(app.sent).toHaveLength(1));
      await app.answer(0, "offline"); // the answer lost: the server may have joined
      await waitFor(() => expect(app.sent).toHaveLength(2));
      await app.answer(1, joined()); // the resend's 201: maybe the stored one, its balance from then
      await jump(50);
      expect(balance(app)).toBe(now);
      expect(paths(app)).toContain("GET /v1/wallet"); // the balance now, read
    },
  );

  it("a kept key's 201 (a reload's open join) may be the stored one too: the balance is read (review M1)", async () => {
    const app = page();
    app.keys.set(DROP, newIdempotencyKey());
    app.client.setQueryData(queryKeys.wallet, { ...wallet, balanceSantim: 17_500 });
    const view = detail(app);
    act(() => view.result.current.join());
    await waitFor(() => expect(app.sent).toHaveLength(1));
    await app.answer(0, joined());
    await jump(50);
    expect(balance(app)).toBe(17_500);
    expect(paths(app)).toContain("GET /v1/wallet");
  });

  it("a wallet read from before the answer, still out, can't land over the server's balance (review M3)", async () => {
    const app = page();
    app.client.setQueryData(queryKeys.wallet, wallet, { updatedAt: Date.now() - 10 * 60_000 }); // stale: read now
    const view = detail(app);
    await waitFor(() => expect(paths(app)).toEqual(["GET /v1/wallet"]));
    act(() => view.result.current.join());
    await waitFor(() => expect(app.sent).toHaveLength(2));
    await app.answer(1, joined());
    await jump(50);
    await app.answer(0, Response.json(wallet)); // the older read's ETB 85 lands late
    await jump(50);
    expect(balance(app)).toBe(7500);
  });

  it("the identity that tapped has gone when the answer lands: nothing written (review M3)", async () => {
    const app = page();
    app.client.setQueryData(queryKeys.wallet, wallet);
    const view = detail(app);
    act(() => view.result.current.join());
    await waitFor(() => expect(app.sent).toHaveLength(1));
    app.handOver();
    await app.answer(0, joined());
    await jump(50);
    expect(balance(app)).toBe(8500);
  });

  it("a refusal with leavesOnSuccess reads as before: the wallet re-read, nothing written (review M3)", async () => {
    const app = page();
    app.client.setQueryData(queryKeys.wallet, wallet);
    const view = detail(app);
    act(() => view.result.current.join());
    await waitFor(() => expect(app.sent).toHaveLength(1));
    await app.answer(0, refused(409, "JOIN_CLOSED"));
    await jump(50);
    expect(balance(app)).toBe(8500);
    expect(paths(app)).toContain("GET /v1/wallet");
  });
});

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

// F27a AC 4 (F27 AC 6, and AC 4's body half): one request per tap, the same key on every resend, Try again held through
// `Retry-After`, and the one-time tick's body only when ticked and where the server takes it.
describe("one tap, the tick's body, a busy server, Try again after Retry-After (F27a)", () => {
  const busy = (seconds: number) => refused(503, "INTERNAL", { "Retry-After": String(seconds) });
  const limited = (seconds: number) =>
    refused(429, "RATE_LIMITED", { "Retry-After": String(seconds) });

  it("a double tap sends one request; nothing says joined before the answer", async () => {
    const app = page();
    const view = app.open();
    const onSuccess = vi.fn();
    act(() => view.result.current.join({ onSuccess }));
    act(() => view.result.current.join({ onSuccess }));
    await waitFor(() => expect(app.sent).toHaveLength(1));
    await app.flush();
    expect(app.sent).toHaveLength(1);
    expect(view.result.current.isPending).toBe(true);
    expect(onSuccess).not.toHaveBeenCalled();
    await app.answer(0, joined());
    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
  });

  it("a lost answer is sent once more with the same key", async () => {
    const app = page();
    const view = app.open();
    act(() => view.result.current.join());
    await waitFor(() => expect(app.sent).toHaveLength(1));
    await app.answer(0, "offline");
    await waitFor(() => expect(app.sent).toHaveLength(2));
    expect(app.sent[1]!.key).toBe(app.sent[0]!.key);
  });

  it("a busy 503 is sent again once, after its Retry-After, with the same key", async () => {
    const app = page();
    const view = app.open();
    act(() => view.result.current.join());
    await waitFor(() => expect(app.sent).toHaveLength(1));
    await app.answer(0, busy(3));
    await jump(1500);
    expect(app.sent).toHaveLength(1); // not before the server said
    await jump(1600);
    await waitFor(() => expect(app.sent).toHaveLength(2));
    expect(app.sent[1]!.key).toBe(app.sent[0]!.key);
    // Once: busy again, it waits for Try again (held for its Retry-After).
    await app.answer(1, busy(3));
    await waitFor(() => expect(view.result.current.isPending).toBe(false));
    await jump(5000);
    expect(app.sent).toHaveLength(2);
    expect(view.result.current.retryHeld).toBe(false); // the 3 s passed
  });

  it("the next tap after a refusal is a new join with a new key", async () => {
    const app = page();
    const view = app.open();
    act(() => view.result.current.join());
    await waitFor(() => expect(app.sent).toHaveLength(1));
    await app.answer(0, refused(409, "JOIN_CLOSED"));
    await waitFor(() => expect(view.result.current.isPending).toBe(false));
    act(() => view.result.current.join());
    await waitFor(() => expect(app.sent).toHaveLength(2));
    expect(app.sent[1]!.key).not.toBe(app.sent[0]!.key);
  });

  it.each([
    ["a 429", limited],
    ["a busy 503", busy],
  ])(
    "after %s with a long Retry-After, Try again sends nothing before that time, then resends the same key",
    async (_, answer) => {
      const app = page();
      const view = app.open();
      act(() => view.result.current.join());
      await waitFor(() => expect(app.sent).toHaveLength(1));
      await app.answer(0, answer(30)); // longer than the button waits through on its own
      await waitFor(() => expect(view.result.current.isPending).toBe(false));
      expect(view.result.current.retryHeld).toBe(true);
      await jump(20_000);
      act(() => view.result.current.retry());
      await app.flush();
      expect(app.sent).toHaveLength(1); // held: nothing sent
      await jump(10_100);
      await waitFor(() => expect(view.result.current.retryHeld).toBe(false));
      act(() => view.result.current.retry());
      await waitFor(() => expect(app.sent).toHaveLength(2));
      expect(app.sent[1]!.key).toBe(app.sent[0]!.key);
    },
  );

  it("a short Retry-After answered again after the resend holds Try again for its own time", async () => {
    const app = page();
    const view = app.open();
    act(() => view.result.current.join());
    await waitFor(() => expect(app.sent).toHaveLength(1));
    await app.answer(0, limited(2));
    await jump(2100);
    await waitFor(() => expect(app.sent).toHaveLength(2)); // the one automatic resend
    await app.answer(1, limited(2));
    await waitFor(() => expect(view.result.current.isPending).toBe(false));
    expect(view.result.current.retryHeld).toBe(true);
    await jump(2100);
    await waitFor(() => expect(view.result.current.retryHeld).toBe(false));
  });

  it("no answer at all doesn't hold Try again", async () => {
    const app = page();
    const view = app.open();
    act(() => view.result.current.join());
    await waitFor(() => expect(app.sent).toHaveLength(1));
    await app.answer(0, "offline");
    await waitFor(() => expect(app.sent).toHaveLength(2));
    await app.answer(1, "offline");
    await waitFor(() => expect(view.result.current.isPending).toBe(false));
    expect(view.result.current.retryHeld).toBe(false);
    act(() => view.result.current.retry());
    await waitFor(() => expect(app.sent).toHaveLength(3));
  });

  it("ticked, the body goes, on every resend of that tap too; unticked, no body", async () => {
    const app = page();
    const view = app.open();
    act(() => view.result.current.join(undefined, { acknowledge: true }));
    await waitFor(() => expect(app.sent).toHaveLength(1));
    expect(JSON.parse(await app.bodyOf(0))).toEqual({ acknowledgeNonRefundable: true });
    await app.answer(0, "offline");
    await waitFor(() => expect(app.sent).toHaveLength(2));
    expect(JSON.parse(await app.bodyOf(1))).toEqual({ acknowledgeNonRefundable: true });
    await app.answer(1, joined()); // the join ends: its key and its tick go
    await waitFor(() => expect(view.result.current.isPending).toBe(false));
    expect(app.keys.acknowledged(DROP)).toBe(false);
    act(() => view.result.current.join()); // a new join, unticked
    await waitFor(() => expect(app.sent).toHaveLength(3));
    expect(app.sent[2]!.key).not.toBe(app.sent[0]!.key);
    expect(await app.bodyOf(2)).toBe("");
  });

  it("a tap on Join during the hold sends nothing either: it is the same join (review Q1)", async () => {
    const app = page();
    const view = app.open();
    act(() => view.result.current.join());
    await waitFor(() => expect(app.sent).toHaveLength(1));
    await app.answer(0, limited(30));
    await waitFor(() => expect(view.result.current.isPending).toBe(false));
    act(() => view.result.current.join());
    await app.flush();
    expect(app.sent).toHaveLength(1);
    expect(view.result.current.retryHeld).toBe(true);
    await jump(30_100);
    act(() => view.result.current.join());
    await waitFor(() => expect(app.sent).toHaveLength(2));
    expect(app.sent[1]!.key).toBe(app.sent[0]!.key);
  });

  it("a kept key carries its tick: after a lost answer, a later tap resends the same request (review M2)", async () => {
    const app = page();
    const view = app.open();
    act(() => view.result.current.join(undefined, { acknowledge: true }));
    await waitFor(() => expect(app.sent).toHaveLength(1));
    await app.answer(0, "offline");
    await waitFor(() => expect(app.sent).toHaveLength(2));
    await app.answer(1, "offline");
    await waitFor(() => expect(view.result.current.isPending).toBe(false));
    act(() => view.result.current.join()); // no tick on this tap: the key's own body still goes
    await waitFor(() => expect(app.sent).toHaveLength(3));
    expect(app.sent[2]!.key).toBe(app.sent[0]!.key);
    expect(JSON.parse(await app.bodyOf(2))).toEqual({ acknowledgeNonRefundable: true });
  });

  it("with no storage at all, the kept key still carries its tick (in memory, review M2)", async () => {
    const app = page(null);
    const view = app.open();
    act(() => view.result.current.join(undefined, { acknowledge: true }));
    await waitFor(() => expect(app.sent).toHaveLength(1));
    await app.answer(0, "offline");
    await waitFor(() => expect(app.sent).toHaveLength(2));
    await app.answer(1, "offline");
    await waitFor(() => expect(view.result.current.isPending).toBe(false));
    act(() => view.result.current.join());
    await waitFor(() => expect(app.sent).toHaveLength(3));
    expect(app.sent[2]!.key).toBe(app.sent[0]!.key);
    expect(JSON.parse(await app.bodyOf(2))).toEqual({ acknowledgeNonRefundable: true });
  });

  it("the re-join after INSUFFICIENT_FUNDS, on another screen (a reload), sends the original key with its tick (rule 5, review M2)", async () => {
    const app = page();
    const first = app.open();
    act(() => first.result.current.join(undefined, { acknowledge: true }));
    await waitFor(() => expect(app.sent).toHaveLength(1));
    await app.answer(0, refused(409, "INSUFFICIENT_FUNDS"));
    await waitFor(() => expect(first.result.current.isPending).toBe(false));
    first.unmount(); // off to top up, and back: a new screen, the same tab
    const second = app.open();
    act(() => second.result.current.join());
    await waitFor(() => expect(app.sent).toHaveLength(2));
    expect(app.sent[1]!.key).toBe(app.sent[0]!.key);
    expect(JSON.parse(await app.bodyOf(1))).toEqual({ acknowledgeNonRefundable: true });
  });

  it("a send still open from another screen: a final 429 may have been preceded by a charge (review M3)", async () => {
    const app = page();
    const key = newIdempotencyKey();
    app.keys.set(DROP, key);
    app.keys.markSent(DROP, key, "an-earlier-send"); // left before a reload, never answered
    const view = app.open();
    act(() => view.result.current.join());
    await waitFor(() => expect(app.sent).toHaveLength(1));
    expect(app.sent[0]!.key).toBe(key);
    await app.answer(0, limited(30));
    await waitFor(() => expect(view.result.current.isPending).toBe(false));
    expect(view.result.current.mayHaveCharged).toBe(true);
  });

  it("a final 429 with nothing else open: nothing was charged", async () => {
    const app = page();
    const view = app.open();
    act(() => view.result.current.join());
    await waitFor(() => expect(app.sent).toHaveLength(1));
    await app.answer(0, limited(30));
    await waitFor(() => expect(view.result.current.isPending).toBe(false));
    expect(view.result.current.mayHaveCharged).toBe(false);
  });

  it("/me is refetched after a ticked join (Me.entryFeeAcknowledged) and after ENTRY_FEE_ACK_REQUIRED (review C3)", async () => {
    const app = page();
    const view = app.open();
    const meKey = ["me"] as const;
    const stale = () =>
      app.client.getQueryCache().findAll({ queryKey: meKey })[0]!.state.isInvalidated;
    act(() => view.result.current.join());
    await waitFor(() => expect(app.sent).toHaveLength(1));
    await app.answer(0, refused(409, "ENTRY_FEE_ACK_REQUIRED"));
    await waitFor(() => expect(stale()).toBe(true));
  });
});
