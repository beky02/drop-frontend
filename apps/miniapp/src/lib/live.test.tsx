// The mini-app's live wiring (F05b): the user's state refetched after snapshots and ends (throttled per drop), a new
// client whenever the session's identity changes (SEC2, F02d), refused tickets reported, the validator and loopback ws: only
// with the dev tools. F05a's in-memory fake server and the shared mock's ticket handler (no interception).
import { MOCK_BASE_URL, createApiClient, queryKeys } from "@drop/api";
import { LOCAL_LIVE_URL, createMockApi } from "@drop/api/mocks";
import { createLiveClient, createLiveLog, useLiveDrop, type LiveClientOptions } from "@drop/live";
import { FAKE_LIVE_URL, createFakeLive, liveStory, type FakeLive } from "@drop/live/testing";
import { createSchemaValidator } from "@drop/live/validate";
import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AppLiveProvider,
  REFETCH_EVERY_MS,
  YOU_WAIT_MS,
  createAppLive,
  createMiniappLive,
  type RefetchWhy,
} from "./live";
import {
  markDropChanged,
  refetchUserState,
  writeUserNumbers,
  type UserNumbers,
} from "./user-numbers";
import type { SessionSnapshot, SessionStatus } from "./session";

// F62 (review S1/Q2): whether the app makes the live log, watched; it still makes the real one.
vi.mock("@drop/live", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@drop/live")>();
  return {
    ...actual,
    createLiveLog: vi.fn(actual.createLiveLog),
    createLiveClient: vi.fn(actual.createLiveClient),
  };
});

const DROP = "d0000000-0000-4000-8000-0000000a1700";
const OTHER = "d0000000-0000-4000-8000-000000055000";

/** A session whose status and identity the test moves separately. */
function fakeSession(status: SessionStatus = "idle") {
  const listeners = new Set<() => void>();
  let snapshot: SessionSnapshot = { status, consentRequired: false, identity: 0 };
  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSnapshot: () => snapshot,
    pending: () => null,
    onWork: () => () => {},
    /** Publishes `next`; `handOver` starts a new identity with it (as session.ts does when a hand-over begins). */
    publish(next: SessionStatus, { handOver = false } = {}) {
      const identity = snapshot.identity + (handOver ? 1 : 0);
      snapshot = { status: next, consentRequired: false, identity };
      act(() => listeners.forEach((listener) => listener()));
    },
  };
}

let fake: FakeLive;
const stops: (() => void)[] = [];
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(Date.UTC(2026, 10, 21, 17, 36, 40));
  fake = createFakeLive({ validateClient: createSchemaValidator("ClientMessage") });
});
afterEach(() => {
  for (const stop of stops.splice(0)) stop();
  vi.useRealTimers();
});

function setup({
  devTools = true,
  liveUrl = FAKE_LIVE_URL,
  session = fakeSession("signed-in"),
  ticketFetch,
  random = () => 0,
  log,
}: {
  log?: LiveClientOptions["log"];
  devTools?: boolean;
  liveUrl?: string;
  session?: ReturnType<typeof fakeSession>;
  ticketFetch?: (request: Request) => Promise<Response>;
  /** The refetch jitter's source after a cancel (F05g R5); 0: at once. */
  random?: () => number;
} = {}) {
  const mock = createMockApi({ liveUrl });
  const refetch = vi.fn<(dropId: string, why: RefetchWhy) => void>();
  const write = vi.fn<(dropId: string, numbers: UserNumbers) => void>();
  const dropChanged = vi.fn<(dropId: string) => void>();
  const made: LiveClientOptions[] = [];
  const live = createAppLive({
    dropChanged,
    api: createApiClient({
      baseUrl: MOCK_BASE_URL,
      getToken: () => "t",
      fetch: ticketFetch ?? mock.fetch,
    }),
    session,
    refetch,
    write,
    devTools,
    random,
    log,
    loadValidator: async () => createSchemaValidator(),
    createClient: (options) => {
      made.push(options);
      return createLiveClient({ ...options, WebSocket: fake.WebSocket, random: () => 0 });
    },
  });
  stops.push(live.start(), () => live.getClient().close());
  const story = liveStory({ dropId: DROP, startedAtMs: fake.serverNow() - 2_200_000 });
  return { live, refetch, write, dropChanged, made, mock, session, story };
}

/** Follow a drop on the store's current client, as a mounted useLiveDrop would. */
function follow(live: ReturnType<typeof createAppLive>, dropId = DROP) {
  const stop = live.getClient().subscribe(dropId, () => {});
  stops.push(stop);
  return () => live.getClient().view(dropId);
}

const run = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
/** When `refetch` was called for each drop, in ms after the first call (the first snapshot's arrival). */
const calls = (refetch: ReturnType<typeof vi.fn>, at: number[], dropId: string) =>
  refetch.mock.calls.flatMap(([id], i) => (id === dropId ? [at[i]! - at[0]!] : []));

describe("the user's state after the socket says it may be out of date (005, 0.5.0)", () => {
  it("a snapshot refetches at once, then at most once per 2.5 s per drop, the last one trailing", async () => {
    const { live, refetch, story } = setup();
    const at: number[] = [];
    const start = Date.now();
    refetch.mockImplementation(() => at.push(Date.now() - start));
    const other = liveStory({ dropId: OTHER, startedAtMs: story.startedAtMs });
    fake.play({
      name: "hot",
      dropId: DROP,
      subReplies: [
        { messages: [story.snapshot(3410, 2200)] },
        { messages: [story.snapshot(3416, 2216)] },
        { messages: [story.snapshot(3420, 2220)] },
        { messages: [story.snapshot(3424, 2224)] },
      ],
      // Merged bids under load read as gaps (005 #3): a resubscribe and a snapshot each.
      steps: [
        { afterMs: 100, do: "send", messages: [story.bid(3415, 2215)] },
        { afterMs: 400, do: "send", messages: [story.bid(3419, 2219)] },
        { afterMs: 3000, do: "send", messages: [story.bid(3423, 2223)] },
      ],
    });
    fake.play({
      name: "calm",
      dropId: OTHER,
      subReplies: [{ messages: [other.snapshot(120, 2200)] }],
      steps: [],
    });
    const view = follow(live);
    await run(150);
    follow(live, OTHER);
    await run(6000);
    expect(view().snapshot?.seq).toBe(3424);
    expect(fake.subs(DROP)).toBe(4);
    // Snapshots at ≈0, 100, 500, 3500 ms: the first at once, 100 and 500 in one trailing call at 2.5 s, 3500 at 5 s.
    expect(REFETCH_EVERY_MS).toBe(2500);
    expect(calls(refetch, at, DROP)).toEqual([0, 2500, 5000]);
    // The first may be answered by a read just made; the trailing ones always read (F57).
    expect(refetch.mock.calls.filter(([id]) => id === DROP).map(([, why]) => why)).toEqual([
      "snapshot",
      "latest",
      "latest",
    ]);
    // Another drop has its own window: refetched once, as soon as it was followed (150 ms), not held to 2.5 s.
    const others = calls(refetch, at, OTHER);
    expect(others).toHaveLength(1);
    expect(others[0]).toBeGreaterThanOrEqual(140);
    expect(others[0]).toBeLessThan(200);
  });

  it("a you that came with the sub: nothing read, REST only marked stale — the server already said (F57)", async () => {
    const { live, refetch, story } = setup();
    fake.play({
      name: "you first",
      dropId: DROP,
      subReplies: [{ messages: [story.you(3410, 2200), story.snapshot(3410, 2200)] }],
      steps: [],
    });
    const view = follow(live);
    await run(100);
    expect(view().you?.seq).toBe(3410);
    expect(refetch.mock.calls).toEqual([[DROP, "you"]]);
  });

  it("the you that follows a snapshot within ~1 s stands in for the read; without one, the read goes after the wait (F57)", async () => {
    const { live, refetch, story } = setup();
    const other = liveStory({ dropId: OTHER, startedAtMs: story.startedAtMs });
    fake.play({
      name: "you after",
      dropId: DROP,
      subReplies: [{ messages: [story.snapshot(3410, 2200)] }],
      steps: [{ afterMs: 300, do: "send", messages: [story.you(3410, 2200)] }],
    });
    fake.play({
      name: "no you",
      dropId: OTHER,
      subReplies: [{ messages: [other.snapshot(120, 2200)] }],
      steps: [],
    });
    follow(live);
    follow(live, OTHER);
    await run(YOU_WAIT_MS - 100);
    expect(refetch).not.toHaveBeenCalled(); // nothing read while the `you` may still come
    await run(200);
    expect(refetch.mock.calls).toEqual([
      [DROP, "you"],
      [OTHER, "snapshot"],
    ]);
  });

  it("a cancelled drop refetches at once, whatever the throttle; a close reads none of the money (0.13.34: a postpone ends nothing)", async () => {
    const { live, refetch, story } = setup();
    const at: number[] = [];
    const start = Date.now();
    refetch.mockImplementation(() => at.push(Date.now() - start));
    fake.play({
      name: "cancelled",
      dropId: DROP,
      subReplies: [{ messages: [story.snapshot(3410, 2200)] }],
      // After the snapshot's read (no `you` came: at the wait's end, 1 s), inside its 2.5 s window.
      steps: [{ afterMs: YOU_WAIT_MS + 100, do: "send", messages: [story.cancelled(3410, 2201)] }],
    });
    const other = liveStory({ dropId: OTHER, startedAtMs: story.startedAtMs });
    fake.play({
      name: "closed",
      dropId: OTHER,
      subReplies: [{ messages: [other.snapshot(120, 2200)] }],
      steps: [{ afterMs: 3000, do: "send", messages: [other.closed(120, 2203, "Meron_19")] }],
    });
    follow(live);
    follow(live, OTHER);
    await run(4000);
    expect(calls(refetch, at, DROP)).toEqual([0, 100]);
    // The result comes from GET /drops/{id}/result (F08): the end reads none of the user's money; a drop they are in
    // marks their lists (`closed`: My drops, a win's pendingClaim; F57).
    expect(calls(refetch, at, OTHER)).toEqual([0, 3000 - YOU_WAIT_MS]);
    expect(refetch.mock.calls.filter(([id]) => id === OTHER).map(([, why]) => why)).toEqual([
      "snapshot",
      "closed",
    ]);
  });

  it("R5: a cancel refetches once after a random 0–10 s (F75 R3), and a hand-over drops the wait (F05g)", async () => {
    const session = fakeSession("signed-in");
    const { live, refetch, story } = setup({ session, random: () => 0.9995 });
    const at: number[] = [];
    const start = Date.now();
    refetch.mockImplementation(() => at.push(Date.now() - start));
    fake.play({
      name: "cancelled",
      dropId: DROP,
      subReplies: [{ messages: [story.snapshot(3410, 2200)] }],
      steps: [{ afterMs: 100, do: "send", messages: [story.cancelled(3410, 2201)] }],
    });
    follow(live);
    await run(9_000);
    // The cancel's (at 100 ms) waits 9,995 ms; the snapshot's wait for a `you` ends after the cancel, which reads anyway.
    expect(refetch).not.toHaveBeenCalled();
    await run(5000);
    expect(refetch.mock.calls).toEqual([[DROP, "ended"]]);
    const [cancel] = at;
    expect(cancel).toBeGreaterThanOrEqual(10_094);
    expect(cancel).toBeLessThan(10_150);

    // Again, with a hand-over while the cancel's refetch waits: the old identity's is dropped.
    const second = setup({ session: fakeSession("signed-in"), random: () => 0.9995 });
    const times: number[] = [];
    const from = Date.now();
    second.refetch.mockImplementation(() => times.push(Date.now() - from));
    const other = liveStory({ dropId: OTHER, startedAtMs: second.story.startedAtMs });
    fake.play({
      name: "cancelled again",
      dropId: OTHER,
      subReplies: [{ messages: [other.snapshot(3410, 2200)] }],
      steps: [{ afterMs: 100, do: "send", messages: [other.cancelled(3410, 2201)] }],
    });
    follow(second.live, OTHER);
    await run(500);
    second.session.publish("signing-in", { handOver: true });
    await run(12_000);
    // The cancel's, due at 10.1 s, went with the old identity, and so did the snapshot's wait for a `you` (due at 1 s):
    // nothing at all for the next identity (review Q3).
    expect(second.refetch).not.toHaveBeenCalled();
  });

  it("a postpone ends nothing (0.13.34, no funding gate): no ended refetch, the drop stays SCHEDULED with its new start", async () => {
    const { live, refetch } = setup();
    const at: number[] = [];
    const start = Date.now();
    refetch.mockImplementation(() => at.push(Date.now() - start));
    // Before the start: a scheduled drop, then an admin moves it two hours on.
    const upcoming = liveStory({ dropId: DROP, startedAtMs: fake.serverNow() + 1_800_000 });
    const scheduled = {
      ...upcoming.snapshot(0, 0),
      serverTime: new Date(fake.serverNow()).toISOString(),
      status: "SCHEDULED" as const,
      startedAt: null,
      deadlineAt: null,
      phaseIndex: null,
      resetS: null,
      nextPhaseAt: null,
    };
    fake.play({
      name: "postponed",
      dropId: DROP,
      subReplies: [{ messages: [scheduled] }],
      steps: [
        {
          // After the snapshot's read (no `you` came: at the wait's end), inside its 2.5 s window.
          afterMs: YOU_WAIT_MS + 100,
          do: "send",
          messages: [{ ...upcoming.postponed(0, 0, 7200), serverTime: scheduled.serverTime }],
        },
      ],
    });
    const view = follow(live);
    await run(YOU_WAIT_MS + 1000);
    expect(view().status).toBe("SCHEDULED");
    expect(view().moved?.startAt).toBe(upcoming.at(7200)); // the move arrived (review Q3)
    expect(view().end).toBeNull();
    // The snapshot's own refetch only (005): no second one 100 ms later for an end that didn't happen.
    expect(calls(refetch, at, DROP)).toEqual([0]);
  });

  it("a cancelled drop known only from a snapshot (its event lost to a resync) refetches at once, you or not (review S1)", async () => {
    const { live, refetch, story } = setup();
    const at: number[] = [];
    const start = Date.now();
    refetch.mockImplementation(() => at.push(Date.now() - start));
    fake.play({
      name: "cancelled during a resync",
      dropId: DROP,
      subReplies: [
        { messages: [story.snapshot(3410, 2200)] },
        // The resync's `you` comes first, then the snapshot: the drop was cancelled meanwhile.
        {
          delayMs: 300,
          messages: [story.you(3415, 2215), story.snapshot(3415, 2215, { status: "CANCELLED" })],
        },
      ],
      steps: [
        { afterMs: 100, do: "send", messages: [story.bid(3415, 2215)] }, // a gap: resubscribe
        { afterMs: 100, do: "send", messages: [story.cancelled(3415, 2215)] }, // ignored while resyncing
      ],
    });
    const view = follow(live);
    await run(1000);
    expect(view().status).toBe("CANCELLED");
    expect(view().end).toBeNull(); // the event never applied, so no onEnd
    // At once (the resync's answer, ≈400 ms), not held to the 2.5 s window, and not skipped for the `you`; the first
    // snapshot's wait for a `you` ends after it and reads nothing more.
    expect(refetch.mock.calls).toEqual([[DROP, "ended"]]);
    expect(at[0]).toBeGreaterThanOrEqual(400);
    expect(at[0]).toBeLessThan(500);
  });

  it("the socket's start, postpone, close or cancel of a drop marks its own read stale, nothing read (F66b item 9)", async () => {
    const { live, dropChanged, refetch, story } = setup();
    fake.play({
      name: "moved, then started",
      dropId: DROP,
      subReplies: [{ messages: [] }],
      steps: [
        { afterMs: 300, do: "send", messages: [story.postponed(0, -600, 86_400)] },
        { afterMs: 300, do: "send", messages: [{ ...story.started(), seq: 1 }] },
      ],
    });
    live.getClient().subscribe(DROP, () => {}, { lifecycleOnly: true });
    await run(1000);
    const moved = story.postponed(0, -600, 86_400);
    expect(dropChanged.mock.calls).toEqual([
      [DROP, { startAt: moved.startAt, postponedFromStartAt: moved.postponedFromStartAt }],
      [DROP, { status: "LIVE" }],
    ]);
    expect(refetch).not.toHaveBeenCalled(); // the user's own state: nothing of theirs moved
  });

  describe("the cached drop takes an event's facts; a re-read can't put the old ones back (F71; F66b L3)", () => {
    const OLD = "2026-12-05T12:00:00Z";
    const NEW = "2026-12-06T12:00:00Z";
    const cached = (queryClient: QueryClient) =>
      queryClient.setQueryData(queryKeys.drop(DROP), {
        id: DROP,
        status: "SCHEDULED",
        startAt: OLD,
        postponedFromStartAt: null,
        product: { name: "LG" },
      });
    const drop = (queryClient: QueryClient) =>
      queryClient.getQueryData<{
        status: string;
        startAt: string;
        postponedFromStartAt: string | null;
      }>(queryKeys.drop(DROP));
    /** A read of the drop answered with the copy from before the change (B31a's ≤ 5 s degraded case). */
    const oldRead = (queryClient: QueryClient) =>
      queryClient.fetchQuery({
        queryKey: queryKeys.drop(DROP),
        queryFn: () =>
          Promise.resolve({
            id: DROP,
            status: "SCHEDULED",
            startAt: OLD,
            postponedFromStartAt: null,
            product: { name: "LG" },
          }),
      });

    it("markDropChanged writes the facts into the cached drop (never its other fields), never marked stale for them (F75 R1), the user's /me untouched", () => {
      const queryClient = new QueryClient();
      cached(queryClient);
      queryClient.setQueryData(queryKeys.dropMe(DROP), { isRegistered: true });
      markDropChanged(queryClient)(DROP, { startAt: NEW, postponedFromStartAt: OLD });
      expect(drop(queryClient)).toMatchObject({
        status: "SCHEDULED",
        startAt: NEW,
        postponedFromStartAt: OLD,
        product: { name: "LG" },
      });
      expect(queryClient.getQueryState(queryKeys.drop(DROP))?.isInvalidated).toBe(false);
      expect(queryClient.getQueryState(queryKeys.dropMe(DROP))?.isInvalidated).toBe(false);
      // An event without facts (a resync's new start a snapshot can't say as a move): nothing to write, so marked.
      markDropChanged(queryClient)(DROP, {});
      expect(queryClient.getQueryState(queryKeys.drop(DROP))?.isInvalidated).toBe(true);
    });

    it("a read within 6 s that still has the old values gets the facts back (never marked stale, F75 R1); past 6 s the read stands", async () => {
      const queryClient = new QueryClient();
      cached(queryClient);
      markDropChanged(queryClient)(DROP, { status: "CANCELLED" });
      await oldRead(queryClient);
      expect(drop(queryClient)?.status).toBe("CANCELLED");
      expect(queryClient.getQueryState(queryKeys.drop(DROP))?.isInvalidated).toBe(false); // no reader reads it again
      await run(6_000);
      await oldRead(queryClient);
      expect(drop(queryClient)?.status).toBe("SCHEDULED"); // the server's newest word by then
    });

    it("a read already on its way when the event comes, answering after it, doesn't put the old start back (L3)", async () => {
      const queryClient = new QueryClient();
      cached(queryClient);
      let answer!: (value: unknown) => void;
      const inFlight = queryClient.fetchQuery({
        queryKey: queryKeys.drop(DROP),
        queryFn: () => new Promise((resolve) => (answer = resolve)),
        staleTime: 0,
      });
      markDropChanged(queryClient)(DROP, { startAt: NEW, postponedFromStartAt: OLD });
      answer({
        id: DROP,
        status: "SCHEDULED",
        startAt: OLD,
        postponedFromStartAt: null,
        product: { name: "LG" },
      });
      await inFlight;
      expect(drop(queryClient)).toMatchObject({ startAt: NEW, postponedFromStartAt: OLD });
      expect(queryClient.getQueryState(queryKeys.drop(DROP))?.isInvalidated).toBe(false);
    });

    it("a read sent before the event that answers 10 s after it doesn't put the old start back: its window runs from when it was sent (F71 C1)", async () => {
      const queryClient = new QueryClient();
      cached(queryClient);
      let answer!: (value: unknown) => void;
      const inFlight = queryClient.fetchQuery({
        queryKey: queryKeys.drop(DROP),
        queryFn: () => new Promise((resolve) => (answer = resolve)),
        staleTime: 0,
      });
      markDropChanged(queryClient)(DROP, { startAt: NEW, postponedFromStartAt: OLD });
      await run(10_000); // a stalled 3G read
      answer({
        id: DROP,
        status: "SCHEDULED",
        startAt: OLD,
        postponedFromStartAt: null,
        product: { name: "LG" },
      });
      await inFlight;
      expect(drop(queryClient)).toMatchObject({ startAt: NEW, postponedFromStartAt: OLD });
      // A read sent past the window is the server's newer word, and a write (by-code's seed) stands at once.
      await oldRead(queryClient);
      expect(drop(queryClient)?.startAt).toBe(OLD);
    });

    it("the window is on the monotonic clock: a phone's clock set back doesn't stretch it (F12i L1)", async () => {
      const queryClient = new QueryClient();
      cached(queryClient);
      markDropChanged(queryClient)(DROP, { status: "CANCELLED" });
      vi.setSystemTime(Date.now() - 3_600_000);
      await run(6_000);
      // (TanStack dates its own staleness on Date.now: marked, so the read goes out.)
      void queryClient.invalidateQueries({ queryKey: queryKeys.drop(DROP), refetchType: "none" });
      await oldRead(queryClient);
      expect(drop(queryClient)?.status).toBe("SCHEDULED");
    });

    it("a phone asleep past the window (the monotonic clock stops, the wall clock doesn't): a fresh read stands (review L6)", async () => {
      const queryClient = new QueryClient();
      cached(queryClient);
      markDropChanged(queryClient)(DROP, { status: "CANCELLED" });
      vi.setSystemTime(Date.now() + 600_000); // ten minutes asleep: performance.now() didn't move
      await oldRead(queryClient);
      expect(drop(queryClient)?.status).toBe("SCHEDULED");
    });

    describe("F75: the lists' rows (F75b R5: an ended drop's card leaves Live without a re-read)", () => {
      const row = (id: string, status: string) => ({ id, status, startAt: OLD, title: "LG" });
      const mine = (dropId: string, status: string) => ({ dropId, status, startAt: OLD });
      const seed = (queryClient: QueryClient, at = Date.now() - 20_000) => {
        queryClient.setQueryData(
          queryKeys.drops("live"),
          { items: [row(DROP, "LIVE"), row(OTHER, "LIVE")], nextCursor: null },
          { updatedAt: at },
        );
        queryClient.setQueryData(
          queryKeys.myDrops("active"),
          { items: [mine(DROP, "LIVE"), { dropId: OTHER, status: "LIVE" }] },
          { updatedAt: at },
        );
        queryClient.setQueryData(
          [...queryKeys.myDropsRoot, "pages", "finished"],
          { pages: [{ items: [mine(DROP, "LIVE")] }], pageParams: [null] },
          { updatedAt: at },
        );
      };

      it("an event's status and start go into the drop's rows only, as the server said, keeping each list's age; no field or row made up; nothing marked", async () => {
        const queryClient = new QueryClient();
        const at = Date.now() - 20_000;
        seed(queryClient, at);
        markDropChanged(queryClient)(DROP, { status: "AWARDED" });
        markDropChanged(queryClient)(DROP, { startAt: NEW, postponedFromStartAt: OLD });
        await run(10); // the rows are the writer's chunk's
        expect(queryClient.getQueryData(queryKeys.drops("live"))).toEqual({
          items: [{ ...row(DROP, "AWARDED"), startAt: NEW }, row(OTHER, "LIVE")],
          nextCursor: null,
        });
        expect(queryClient.getQueryData(queryKeys.myDrops("active"))).toEqual({
          items: [
            { ...mine(DROP, "AWARDED"), startAt: NEW },
            { dropId: OTHER, status: "LIVE" },
          ],
        });
        expect(queryClient.getQueryData([...queryKeys.myDropsRoot, "pages", "finished"])).toEqual({
          pages: [{ items: [{ ...mine(DROP, "AWARDED"), startAt: NEW }] }],
          pageParams: [null],
        });
        for (const queryKey of [queryKeys.drops("live"), queryKeys.myDrops("active")]) {
          expect(queryClient.getQueryState(queryKey)?.dataUpdatedAt).toBe(at);
          expect(queryClient.getQueryState(queryKey)?.isInvalidated).toBe(false);
        }
      });

      it("newest wins: a list read within 6 s that still says the old status gets the facts back; past 6 s it stands", async () => {
        const queryClient = new QueryClient();
        seed(queryClient);
        markDropChanged(queryClient)(DROP, { status: "AWARDED" });
        await run(10);
        const oldList = () =>
          queryClient.fetchQuery({
            queryKey: queryKeys.drops("live"),
            queryFn: () => Promise.resolve({ items: [row(DROP, "LIVE")], nextCursor: null }),
            staleTime: 0,
          });
        await oldList(); // B31's shared copy, made before the close
        await run(10);
        expect(queryClient.getQueryData(queryKeys.drops("live"))).toMatchObject({
          items: [{ id: DROP, status: "AWARDED" }],
        });
        await run(6_000);
        await oldList();
        await run(10);
        expect(queryClient.getQueryData(queryKeys.drops("live"))).toMatchObject({
          items: [{ id: DROP, status: "LIVE" }],
        });
      });
    });

    it("two events within the window: the newer status replaces the older, the older's other facts kept (review Q3, L5)", async () => {
      const queryClient = new QueryClient();
      cached(queryClient);
      markDropChanged(queryClient)(DROP, { startAt: NEW, postponedFromStartAt: OLD });
      markDropChanged(queryClient)(DROP, { status: "LIVE" });
      await run(1_000);
      markDropChanged(queryClient)(DROP, { status: "PAUSED" });
      await oldRead(queryClient);
      expect(drop(queryClient)).toMatchObject({
        status: "PAUSED",
        startAt: NEW,
        postponedFromStartAt: OLD,
      });
    });

    it("a resync's new start (told without facts) ends the kept start: a later read of the server's newest start stands (review L2)", async () => {
      const queryClient = new QueryClient();
      cached(queryClient);
      markDropChanged(queryClient)(DROP, { startAt: NEW, postponedFromStartAt: OLD });
      await run(4_000);
      markDropChanged(queryClient)(DROP, {}); // a resync snapshot with another start again
      const NEWER = "2026-12-07T12:00:00Z";
      await queryClient.fetchQuery({
        queryKey: queryKeys.drop(DROP),
        queryFn: () =>
          Promise.resolve({
            id: DROP,
            status: "SCHEDULED",
            startAt: NEWER,
            postponedFromStartAt: OLD,
            product: { name: "LG" },
          }),
      });
      expect(drop(queryClient)?.startAt).toBe(NEWER);
    });

    it("a kept close (AWARDED) is met by a later FULFILLED or FORFEITED read; an unreadable time never loops (review C2, L4)", async () => {
      const queryClient = new QueryClient();
      queryClient.setQueryData(queryKeys.drop(DROP), { id: DROP, status: "LIVE", startAt: OLD });
      markDropChanged(queryClient)(DROP, { status: "AWARDED" });
      await queryClient.fetchQuery({
        queryKey: queryKeys.drop(DROP),
        queryFn: () => Promise.resolve({ id: DROP, status: "FULFILLED", startAt: OLD }),
      });
      expect(drop(queryClient)?.status).toBe("FULFILLED");
      // ... and by FORFEITED (F12i contract N2).
      const forfeited = new QueryClient();
      forfeited.setQueryData(queryKeys.drop(DROP), { id: DROP, status: "LIVE", startAt: OLD });
      markDropChanged(forfeited)(DROP, { status: "AWARDED" });
      await forfeited.fetchQuery({
        queryKey: queryKeys.drop(DROP),
        queryFn: () => Promise.resolve({ id: DROP, status: "FORFEITED", startAt: OLD }),
      });
      expect(drop(forfeited)?.status).toBe("FORFEITED");
      const other = new QueryClient();
      cached(other);
      expect(() => markDropChanged(other)(DROP, { startAt: "not a time" })).not.toThrow();
      await expect(oldRead(other)).resolves.toBeDefined();
    });

    it("no cached drop: nothing written, nothing read", () => {
      const queryClient = new QueryClient();
      markDropChanged(queryClient)(DROP, { status: "LIVE" });
      expect(queryClient.getQueryData(queryKeys.drop(DROP))).toBeUndefined();
    });
  });

  it("refetchUserState invalidates the drop's /me and the wallet — never patches them; an end marks My drops too", () => {
    const queryClient = new QueryClient();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    const set = vi.spyOn(queryClient, "setQueryData");
    refetchUserState(queryClient)(DROP, "snapshot");
    expect(invalidate.mock.calls).toEqual([
      [{ queryKey: queryKeys.dropMe(DROP) }],
      [{ queryKey: queryKeys.wallet }],
    ]);
    invalidate.mockClear();
    refetchUserState(queryClient)(DROP, "ended");
    expect(invalidate.mock.calls).toEqual([
      [{ queryKey: queryKeys.dropMe(DROP) }],
      [{ queryKey: queryKeys.wallet }],
      [{ queryKey: queryKeys.myDropsRoot }],
    ]);
    expect(set).not.toHaveBeenCalled();
  });

  it("one refresh per event (F57): after a snapshot, a key being read or answered within 2.5 s is left alone; past it, or marked stale since, it is read; the trailing call and an end always read", () => {
    let nowMs = 1_000_000;
    const queryClient = new QueryClient();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    const refetch = refetchUserState(queryClient, () => nowMs);
    const answered = (key: readonly unknown[], at: number) =>
      queryClient.setQueryData(key, { answered: true }, { updatedAt: at });
    const invalidated = () => invalidate.mock.calls.map(([filters]) => filters?.queryKey);

    answered(queryKeys.wallet, nowMs - 1_000); // a bid's or a return's read, a second ago
    answered(queryKeys.dropMe(DROP), nowMs - (REFETCH_EVERY_MS + 1)); // older than the window
    refetch(DROP, "snapshot");
    expect(invalidated()).toEqual([queryKeys.dropMe(DROP)]);

    invalidate.mockClear();
    nowMs += REFETCH_EVERY_MS; // the wallet's read is now as old as the window
    refetch(DROP, "snapshot");
    expect(invalidated()).toEqual([queryKeys.dropMe(DROP), queryKeys.wallet]);

    invalidate.mockClear();
    answered(queryKeys.wallet, nowMs);
    answered(queryKeys.dropMe(DROP), nowMs);
    void queryClient.invalidateQueries({ queryKey: queryKeys.wallet, refetchType: "none" }); // a write marked it
    invalidate.mockClear();
    refetch(DROP, "snapshot");
    expect(invalidated()).toEqual([queryKeys.wallet]);

    for (const why of ["latest", "ended"] as const) {
      invalidate.mockClear();
      answered(queryKeys.wallet, nowMs);
      answered(queryKeys.dropMe(DROP), nowMs);
      refetch(DROP, why);
      expect(invalidated()).toEqual(
        why === "ended"
          ? [queryKeys.dropMe(DROP), queryKeys.wallet, queryKeys.myDropsRoot]
          : [queryKeys.dropMe(DROP), queryKeys.wallet],
      );
    }
  });

  it("a close of a drop the user is in marks their lists (My drops' tab, a win's pendingClaim), not their money; a lobby's close marks nothing (F57)", async () => {
    const { live, refetch, story } = setup();
    const other = liveStory({ dropId: OTHER, startedAtMs: story.startedAtMs });
    fake.play({
      name: "mine",
      dropId: DROP,
      subReplies: [{ messages: [story.snapshot(3410, 2200), story.you(3410, 2200)] }],
      steps: [{ afterMs: 100, do: "send", messages: [story.closed(3410, 2201, "Selam_42")] }],
    });
    fake.play({
      name: "not mine",
      dropId: OTHER,
      subReplies: [{ messages: [other.lobby(120, 2200)] }],
      steps: [{ afterMs: 100, do: "send", messages: [other.closed(120, 2201, "Meron_19")] }],
    });
    follow(live);
    follow(live, OTHER);
    await run(300);
    // The close (at once), then the snapshot's `you` came (only marked stale); nothing for the lobby's drop.
    await run(YOU_WAIT_MS);
    expect(refetch.mock.calls).toEqual([
      [DROP, "closed"],
      [DROP, "you"],
    ]);
  });

  it("F75 D7: a closed drop's snapshot (a card that subscribed just after the close) marks the lists and reads nothing: no `you` follows it", async () => {
    const { live, refetch, story } = setup();
    // Staging, 4 Dec 20:19:22: Home's card subscribed to a drop that had closed 50 s before; with no `you` after the
    // snapshot, the wait for one ended in a wallet read 1.2 s later.
    fake.play({
      name: "a card's sub, just after the close",
      dropId: DROP,
      subReplies: [
        {
          messages: [
            story.snapshot(3415, 2215, {
              status: "AWARDED",
              deadlineAt: story.at(2215),
              nextPhaseAt: null,
            }),
          ],
        },
      ],
      steps: [],
    });
    const view = follow(live);
    await run(YOU_WAIT_MS + REFETCH_EVERY_MS + 1000);
    expect(view().status).toBe("AWARDED");
    expect(refetch.mock.calls).toEqual([[DROP, "closed"]]);
  });

  it("a close learned from a resync's snapshot (its event lost meanwhile) marks the lists too, once (review L1)", async () => {
    const { live, refetch, story } = setup();
    fake.play({
      name: "closed during a resync",
      dropId: DROP,
      subReplies: [
        { messages: [story.snapshot(3410, 2200), story.you(3410, 2200)] },
        {
          delayMs: 300,
          messages: [
            story.snapshot(3415, 2215, {
              status: "AWARDED",
              deadlineAt: story.at(2215),
              nextPhaseAt: null,
            }),
            story.you(3415, 2215),
          ],
        },
      ],
      steps: [
        { afterMs: 100, do: "send", messages: [story.bid(3415, 2215)] }, // a gap: resubscribe
        { afterMs: 100, do: "send", messages: [story.closed(3415, 2215, "Meron_19")] }, // ignored while resyncing
      ],
    });
    const view = follow(live);
    await run(YOU_WAIT_MS + 1000);
    expect(view().status).toBe("AWARDED");
    expect(view().end).toBeNull(); // the event never applied, so no onEnd
    expect(refetch.mock.calls.filter(([, why]) => why === "closed")).toEqual([[DROP, "closed"]]);
  });

  it("expectYou after the user's 201: a you at its seq or later stands in; an older one or none reads; a hand-over drops the wait", async () => {
    const session = fakeSession("signed-in");
    const { live, refetch, story } = setup({ session });
    fake.play({
      name: "a you held",
      dropId: DROP,
      subReplies: [{ messages: [story.snapshot(3410, 2200), story.you(3410, 2200)] }],
      steps: [],
    });
    follow(live);
    await run(YOU_WAIT_MS + 100);
    refetch.mockClear();
    live.expectYou(DROP, 3410); // the held `you` is at the 201's seq
    live.expectYou(DROP, 3412); // a 201 the held `you` doesn't count yet, and no newer one comes
    await run(YOU_WAIT_MS);
    expect(refetch.mock.calls).toEqual([
      [DROP, "you"],
      [DROP, "noYou"],
    ]);
    refetch.mockClear();
    live.expectYou(DROP, 3412);
    await run(YOU_WAIT_MS / 2);
    session.publish("signing-in", { handOver: true });
    await run(YOU_WAIT_MS);
    expect(refetch).not.toHaveBeenCalled();
  });

  describe("F75 R1: the one writer of the user's numbers", () => {
    const WALLET = {
      balanceSantim: 8_500,
      balanceCapSantim: 1_000_000,
      freeTokens: 0,
      todaySpentSantim: 2_800,
      dailyLimitSantim: 30_000,
      waitingTopupSantim: 0,
      topupRoomSantim: 991_500,
    };
    const MINE = {
      isRegistered: true,
      entryPaidSantim: 1_000,
      bidsUsed: 4,
      maxBids: 10,
      bids: [{ seq: 1 }, { seq: 2 }, { seq: 3 }, { seq: 4 }],
      spentSantim: 2_800,
      nextBidNumber: 5,
      nextFeeSantim: 1_000,
      isLeader: false,
    };
    const YOU: UserNumbers = {
      balanceSantim: 7_500,
      todaySpentSantim: 3_800,
      dailyLimitSantim: 30_000,
      isRegistered: true,
      entryPaidSantim: 1_000,
      bidsUsed: 4,
      spentSantim: 2_800,
      nextBidNumber: 5,
      nextFeeSantim: 1_000,
      isLeader: true,
      maxBids: 10,
    };

    it("a you's numbers go into the cached wallet and drop/me as the server gave them, never marked stale; the fields it lacks stay", () => {
      const queryClient = new QueryClient();
      queryClient.setQueryData(queryKeys.wallet, WALLET);
      queryClient.setQueryData(queryKeys.dropMe(DROP), MINE);
      writeUserNumbers(queryClient)(DROP, YOU);
      expect(queryClient.getQueryData(queryKeys.wallet)).toEqual({
        ...WALLET,
        balanceSantim: 7_500,
        todaySpentSantim: 3_800,
      });
      expect(queryClient.getQueryData(queryKeys.dropMe(DROP))).toEqual({ ...MINE, isLeader: true });
      expect(queryClient.getQueryState(queryKeys.wallet)?.isInvalidated).toBe(false);
      expect(queryClient.getQueryState(queryKeys.dropMe(DROP))?.isInvalidated).toBe(false);
    });

    it("only into what the cache holds: nothing is made up for a read never made", () => {
      const queryClient = new QueryClient();
      writeUserNumbers(queryClient)(DROP, YOU);
      expect(queryClient.getQueryData(queryKeys.wallet)).toBeUndefined();
      expect(queryClient.getQueryData(queryKeys.dropMe(DROP))).toBeUndefined();
    });

    it("the receipts a you doesn't carry: a bid past them marks drop/me for the next screen that shows them", () => {
      const queryClient = new QueryClient();
      queryClient.setQueryData(queryKeys.dropMe(DROP), MINE);
      writeUserNumbers(queryClient)(DROP, { ...YOU, bidsUsed: 5, nextBidNumber: 6 });
      expect(queryClient.getQueryData(queryKeys.dropMe(DROP))).toMatchObject({
        bidsUsed: 5,
        bids: MINE.bids,
      });
      expect(queryClient.getQueryState(queryKeys.dropMe(DROP))?.isInvalidated).toBe(true);
    });

    it("newest wins: a wallet read requested before the write can't answer over it (cancelled); one requested after stands", async () => {
      const queryClient = new QueryClient();
      queryClient.setQueryData(queryKeys.wallet, WALLET);
      let answer!: (value: unknown) => void;
      void queryClient
        .fetchQuery({
          queryKey: queryKeys.wallet,
          queryFn: () => new Promise((resolve) => (answer = resolve)),
          staleTime: 0,
        })
        .catch(() => {}); // cancelled
      await run(10);
      writeUserNumbers(queryClient)(DROP, YOU);
      await run(0);
      answer({ ...WALLET, balanceSantim: 8_500 }); // from before the bid, too late
      await run(10);
      expect(queryClient.getQueryData(queryKeys.wallet)).toEqual({
        ...WALLET,
        balanceSantim: 7_500,
        todaySpentSantim: 3_800,
      });
      await queryClient.fetchQuery({
        queryKey: queryKeys.wallet,
        queryFn: () => Promise.resolve({ ...WALLET, balanceSantim: 6_500 }), // a later bid elsewhere
        staleTime: 0,
      });
      expect(queryClient.getQueryData(queryKeys.wallet)).toMatchObject({ balanceSantim: 6_500 });
    });

    it("a write that cancelled a fuller read reads again for the screen holding it: the fields a you lacks come from a read after it (review M1)", async () => {
      const queryClient = new QueryClient();
      queryClient.setQueryData(queryKeys.wallet, { ...WALLET, topupRoomSantim: 50_000 });
      const answers: ((value: unknown) => void)[] = [];
      const observer = new QueryObserver(queryClient, {
        queryKey: queryKeys.wallet,
        queryFn: () => new Promise((resolve) => answers.push(resolve)),
        staleTime: 0,
      });
      const stop = observer.subscribe(() => {});
      await run(10); // the screen's read is on its way (the room's phase-2 mount read)
      expect(answers).toHaveLength(1);
      writeUserNumbers(queryClient)(DROP, { ...YOU, balanceSantim: 9_500 });
      await run(10);
      expect(answers).toHaveLength(2); // read again, after the write
      answers[1]!({ ...WALLET, balanceSantim: 9_500, topupRoomSantim: 20_000 });
      await run(10);
      expect(queryClient.getQueryData(queryKeys.wallet)).toMatchObject({
        balanceSantim: 9_500,
        topupRoomSantim: 20_000,
      });
      stop();
    });

    it("an older seq never writes over a newer one: a 201 after its own drop's later you, a snapshot's older you after a 201 (review M2)", () => {
      const queryClient = new QueryClient();
      queryClient.setQueryData(queryKeys.wallet, WALLET);
      const write = writeUserNumbers(queryClient);
      write(DROP, { seq: 53, balanceSantim: 6_500 });
      write(DROP, { seq: 52, balanceSantim: 7_500 }); // the 201 of bid 52, after the you of 53
      expect(queryClient.getQueryData(queryKeys.wallet)).toMatchObject({ balanceSantim: 6_500 });
      write(DROP, { seq: 53, balanceSantim: 6_400 }); // the same seq again: the server's newest word
      expect(queryClient.getQueryData(queryKeys.wallet)).toMatchObject({ balanceSantim: 6_400 });
    });

    it("the store writes a snapshot's you and a bid's you (once each), and reads nothing for them", async () => {
      const { live, refetch, write, story } = setup();
      const you = story.you(3410, 2200, { balanceSantim: 7_500 });
      fake.play({
        name: "a room",
        dropId: DROP,
        subReplies: [{ messages: [story.snapshot(3410, 2200), you] }],
        steps: [],
      });
      follow(live);
      await run(YOU_WAIT_MS + 500);
      expect(write.mock.calls).toEqual([[DROP, expect.objectContaining({ balanceSantim: 7_500 })]]);
      expect(refetch.mock.calls).toEqual([[DROP, "you"]]);
      act(() => {
        live.expectYou(DROP, 3411);
        fake.push(story.bid(3411, 2201));
        fake.push(story.you(3411, 2201, { balanceSantim: 6_500 }));
      });
      await run(YOU_WAIT_MS + 100);
      expect(write.mock.calls.at(-1)).toEqual([
        DROP,
        expect.objectContaining({ balanceSantim: 6_500 }),
      ]);
      expect(refetch.mock.calls.at(-1)).toEqual([DROP, "you"]);
    });
  });

  it("refetchUserState after a you came: nothing read, marked or patched (F75 R1: the writer wrote its numbers)", () => {
    const queryClient = new QueryClient();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    const set = vi.spyOn(queryClient, "setQueryData");
    refetchUserState(queryClient)(DROP, "you");
    expect(invalidate).not.toHaveBeenCalled();
    expect(set).not.toHaveBeenCalled();
  });

  it("refetchUserState after a close: My drops invalidated (read only where it shows), /me left alone (F75 R1), the money untouched", () => {
    const queryClient = new QueryClient();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    refetchUserState(queryClient)(DROP, "closed");
    expect(invalidate.mock.calls).toEqual([[{ queryKey: queryKeys.myDropsRoot }]]);
  });

  it("a snapshot of a drop the user isn't in (an ended drop's public snapshot, on a card or a result) refetches nothing (F57)", async () => {
    const { live, refetch, story } = setup();
    fake.play({
      name: "ended, not mine",
      dropId: DROP,
      subReplies: [
        {
          messages: [
            story.snapshot(3410, 2200, {
              status: "AWARDED",
              isRegistered: false,
              deadlineAt: story.at(2200),
              nextPhaseAt: null,
            }),
          ],
        },
      ],
      steps: [],
    });
    const view = follow(live);
    await run(100);
    expect(view().snapshot?.status).toBe("AWARDED");
    expect(refetch).not.toHaveBeenCalled();
  });
});

describe("a new client when the session's identity changes (SEC2, F02d)", () => {
  it("rebuilt when the identity changes — not on a refresh or a status change alone", () => {
    const session = fakeSession("idle");
    const { live } = setup({ session });
    const clients = [live.getClient()];
    const step = (status: SessionStatus, handOver = false) => {
      session.publish(status, { handOver });
      if (live.getClient() !== clients.at(-1)) clients.push(live.getClient());
      return clients.length;
    };
    // The first sign-in, then a token refresh (signed-in again): one identity.
    expect([step("signing-in"), step("signed-in"), step("signed-in")]).toEqual([1, 1, 1]);
    // The status alone says nothing: only the identity does.
    expect([step("signing-in"), step("signed-in")]).toEqual([1, 1]);
    // A refused refresh: the new identity comes with signing-in, before the new sign-in answers.
    expect([step("signing-in", true), step("signed-in")]).toEqual([2, 2]);
    // A fall to anonymous, then a sign-in after browsing anonymously that fails, then "Try again".
    expect([step("signing-in", true), step("anonymous")]).toEqual([3, 3]);
    expect([step("signing-in", true), step("error")]).toEqual([4, 4]);
    expect([step("signing-in", true), step("signed-in")]).toEqual([5, 5]);
    // A new identity without a status change (a session adopted straight from signed-in).
    expect(step("signed-in", true)).toBe(6);
  });

  it("a hand-over starts the refetch rules afresh: the next identity's first snapshot refetches at once, and the previous window's trailing call never fires (review L1)", async () => {
    const session = fakeSession("signed-in");
    const { live, refetch, story } = setup({ session });
    const at: number[] = [];
    const start = Date.now();
    refetch.mockImplementation(() => at.push(Date.now() - start));
    fake.play({
      name: "hand-over",
      dropId: DROP,
      subReplies: [
        { messages: [story.snapshot(3410, 2200)] },
        { messages: [story.snapshot(3416, 2216)] }, // a resync in the window: a trailing call at 2.5 s
        { messages: [story.snapshot(3420, 2220)] }, // the next identity's client
      ],
      steps: [{ afterMs: 100, do: "send", messages: [story.bid(3415, 2215)] }], // a gap: resubscribe
    });
    follow(live);
    await run(1500); // the first snapshot's read (no `you`: at ≈1 s), and the resync's trailing call due at ≈3.5 s
    session.publish("signing-in", { handOver: true });
    follow(live); // the new client, as the resubscribed useLiveDrop
    await run(4000);
    expect(fake.subs(DROP)).toBe(3);
    // The next identity's first snapshot reads after its own wait for a `you` (≈1 s), not held to the old window.
    const times = calls(refetch, at, DROP);
    expect(times).toHaveLength(2);
    expect(times[0]).toBe(0);
    expect(times[1]).toBeGreaterThanOrEqual(1500);
    expect(times[1]).toBeLessThan(1650);
  });

  it("a hand-over refetches a cancelled drop again for the next identity (review L1)", async () => {
    const session = fakeSession("signed-in");
    const { live, refetch, story } = setup({ session });
    fake.play({
      name: "cancelled, then a hand-over",
      dropId: DROP,
      subReplies: [{ messages: [story.snapshot(3410, 2200, { status: "CANCELLED" })] }],
      steps: [],
    });
    follow(live);
    await run(500);
    expect(refetch).toHaveBeenCalledTimes(1);
    session.publish("signing-in", { handOver: true });
    follow(live);
    await run(500);
    expect(fake.subs(DROP)).toBe(2);
    expect(refetch).toHaveBeenCalledTimes(2);
  });

  it("an identity that changed before start() is caught up", () => {
    const session = fakeSession("signed-in");
    const live = createAppLive({
      api: createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => null }),
      session,
      refetch: () => {},
      devTools: false,
      createClient: (options) => createLiveClient({ ...options, WebSocket: fake.WebSocket }),
    });
    const first = live.getClient();
    session.publish("anonymous", { handOver: true }); // nobody listens yet
    stops.push(live.start(), () => live.getClient().close());
    expect(live.getClient()).not.toBe(first);
  });

  it("AppLiveProvider: a hand-over during a ticket request aborts it; the new client opens the only socket (F05c)", async () => {
    const session = fakeSession("signed-in");
    const answers = createMockApi({ liveUrl: FAKE_LIVE_URL });
    const requests: Request[] = [];
    const { live, story } = setup({
      session,
      ticketFetch: (request) => {
        requests.push(request);
        if (requests.length > 1) return answers.fetch(request);
        return new Promise<Response>((_resolve, reject) =>
          request.signal.addEventListener("abort", () =>
            reject(new DOMException("The operation was aborted.", "AbortError")),
          ),
        );
      },
    });
    fake.play({
      name: "room",
      dropId: DROP,
      subReplies: [{ messages: [story.snapshot(3410, 2200)] }],
      steps: [],
    });
    function Room() {
      const { connection, snapshot } = useLiveDrop(DROP);
      return (
        <p>
          {connection} {snapshot?.seq ?? "…"}
        </p>
      );
    }
    render(
      <AppLiveProvider live={live}>
        <Room />
      </AppLiveProvider>,
    );
    await run(50);
    expect(requests.map((request) => request.signal.aborted)).toEqual([false]);
    session.publish("signing-in", { handOver: true });
    await run(50);
    expect(requests.map((request) => request.signal.aborted)).toEqual([true, false]);
    expect(fake.connections.map((connection) => connection.state)).toEqual(["open"]);
    expect(screen.getByText("live 3410")).toBeInTheDocument();
  });

  it("AppLiveProvider: useLiveDrop connects through the app's api; a hand-over closes that socket and resubscribes on a new one", async () => {
    const session = fakeSession("signed-in");
    const { live, story, mock } = setup({ session });
    fake.play({
      name: "room",
      dropId: DROP,
      subReplies: [{ messages: [story.snapshot(3410, 2200)] }],
      steps: [],
    });
    function Room() {
      const { connection, snapshot } = useLiveDrop(DROP);
      return (
        <p>
          {connection} {snapshot?.seq ?? "…"}
        </p>
      );
    }
    render(
      <AppLiveProvider live={live}>
        <Room />
      </AppLiveProvider>,
    );
    await run(50);
    expect(screen.getByText("live 3410")).toBeInTheDocument();
    expect(mock.log.map((entry) => [entry.op, entry.authenticated])).toEqual([
      ["POST /live/ticket", true],
    ]);
    // Another identity signs in (0.13.0: a hand-over to signed-out opens no socket at all, identity.test.tsx).
    session.publish("signed-in", { handOver: true });
    await run(50);
    expect(fake.connections.map((c) => [c.ticket, c.state])).toEqual([
      ["mock-ticket-1", "closed"],
      ["mock-ticket-2", "open"],
    ]);
    expect(fake.subs(DROP)).toBe(2);
    expect(screen.getByText("live 3410")).toBeInTheDocument();
  });
});

describe("tickets, loopback ws: and the validator", () => {
  it("the validator starts loading when the store starts (an effect), once, not while the first render runs (review P1)", () => {
    const loadValidator = vi.fn(async () => createSchemaValidator());
    const live = createAppLive({
      api: createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => null }),
      session: fakeSession("anonymous"),
      refetch: () => {},
      devTools: true,
      loadValidator,
      createClient: (options) => createLiveClient({ ...options, WebSocket: fake.WebSocket }),
    });
    expect(loadValidator).not.toHaveBeenCalled();
    const stop = live.start();
    stop();
    stops.push(live.start(), () => live.getClient().close()); // StrictMode: start, stop, start
    expect(loadValidator).toHaveBeenCalledTimes(1);
  });

  it("a refused ticket is reported by its code and status only", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { live } = setup({
      ticketFetch: async () =>
        Response.json(
          {
            type: "about:blank",
            title: "Suspended",
            status: 403,
            code: "FORBIDDEN",
            detail: "Bearer t",
          },
          { status: 403, headers: { "Content-Type": "application/problem+json" } },
        ),
    });
    follow(live);
    await run(10);
    expect(warn.mock.calls).toEqual([["[live] ticket refused: FORBIDDEN (403)"]]);
  });

  it("F62: the app makes the live log only on ?livelog=1 (review S1/Q2)", () => {
    vi.mocked(createLiveLog).mockClear();
    try {
      window.history.replaceState(null, "", "/drop/live/?code=AB12");
      createMiniappLive(new QueryClient());
      expect(createLiveLog).not.toHaveBeenCalled();
      window.history.replaceState(null, "", "/drop/live/?code=AB12&livelog=1");
      createMiniappLive(new QueryClient());
      expect(createLiveLog).toHaveBeenCalledTimes(1);
      // The client it made writes into that log (F12i L3/Q1): its `log` is the log's own push.
      const made = vi.mocked(createLiveClient).mock.calls.at(-1)![0];
      expect(made.log).toBe(vi.mocked(createLiveLog).mock.results.at(-1)!.value.push);
    } finally {
      window.sessionStorage.removeItem("drop.livelog");
      window.history.replaceState(null, "", "/");
    }
  });

  it("F62: the store hands its live log to every client it makes, and none when it has none", () => {
    expect(setup({ devTools: true }).made[0]!.log).toBeUndefined();
    expect(setup({ devTools: false }).made[0]!.log).toBeUndefined();
    const log = vi.fn();
    expect(setup({ devTools: false, log }).made[0]!.log).toBe(log);
  });

  it("loopback ws: (the local fake live server) opens only with the dev tools", async () => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const off = setup({ devTools: false, liveUrl: LOCAL_LIVE_URL });
    expect(off.made[0]).toMatchObject({ allowLoopbackWs: false, validate: undefined });
    follow(off.live);
    await run(10);
    expect(fake.connections).toHaveLength(0);
    expect(errors).toHaveBeenCalledWith("[live] refused a ticket whose url isn't wss:");

    const on = setup({ devTools: true, liveUrl: LOCAL_LIVE_URL });
    expect(on.made[0]).toMatchObject({ allowLoopbackWs: true });
    follow(on.live);
    await run(10);
    expect(fake.connections.map((c) => new URL(c.url).origin)).toEqual([
      new URL(LOCAL_LIVE_URL).origin,
    ]);
  });

  it("with the dev tools, a message the contract rejects is dropped and logged once the validator loaded", async () => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const { live, story } = setup({ devTools: true });
    fake.play({
      name: "room",
      dropId: DROP,
      subReplies: [{ messages: [story.snapshot(3410, 2200)] }],
      steps: [],
    });
    const view = follow(live);
    await run(50);
    const bad = story.bid(3411, 2201);
    fake.pushRaw(JSON.stringify({ ...bad, bid: { ...bad.bid, extra: 1 } })); // BidRow takes no extra fields
    await run(10);
    expect(view().snapshot?.seq).toBe(3410);
    expect(errors.mock.calls.map(([line]) => String(line).split(" — ")[0])).toEqual([
      "[live] dropped a message the contract rejects",
    ]);
  });
});
