// @vitest-environment jsdom
// useLiveDrop in a browser-like page: one socket for every component, re-renders on messages only, and the
// window's online / offline / visibility events.
import { MOCK_BASE_URL, createApiClient } from "@drop/api";
import { setupMockServer } from "@drop/api/mocks/node";
import { act, render, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { LIVE_TIMING, createLiveClient, type LiveClient } from "./client";
import { LiveProvider, useLiveDrop, useLiveResync } from "./react";
import { FAKE_LIVE_URL, createFakeLive, liveStory, type FakeLive } from "./testing";
import { createSchemaValidator } from "./validate";

const DROP = "d0000000-0000-4000-8000-0000000a1700";
const mock = setupMockServer({ liveUrl: FAKE_LIVE_URL });
beforeAll(() => mock.listen());
afterAll(() => mock.close());

let fake: FakeLive;
let client: LiveClient;
let story: ReturnType<typeof liveStory>;
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(Date.UTC(2026, 10, 21, 17, 36, 40));
  fake = createFakeLive();
  client = createLiveClient({
    api: createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => "mock-access-1" }),
    WebSocket: fake.WebSocket,
    validate: createSchemaValidator(),
    random: () => 0,
  });
  story = liveStory({ dropId: DROP, startedAtMs: fake.serverNow() - 2_200_000 });
  fake.play({
    name: "room",
    dropId: DROP,
    subReplies: [{ messages: [story.snapshot(3410, 2200)] }],
    steps: [],
  });
});
afterEach(() => {
  client.close();
  vi.useRealTimers();
  mock.reset();
});

const wrapper = ({ children }: { children: ReactNode }) => (
  <LiveProvider client={client}>{children}</LiveProvider>
);
const run = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

describe("useLiveDrop", () => {
  it("connects, subscribes and shows the server's snapshot", async () => {
    const { result } = renderHook(() => useLiveDrop(DROP), { wrapper });
    expect(result.current.connection).toBe("connecting");
    await run(50);
    expect(result.current.connection).toBe("live");
    expect(result.current.snapshot?.seq).toBe(3410);
    expect(result.current.serverOffsetMs).toBe(0);
  });

  it("two components share one socket and one sub", async () => {
    function Room() {
      const { snapshot } = useLiveDrop(DROP);
      return <p>{snapshot?.bidCount ?? "…"}</p>;
    }
    const page = render(
      <>
        <Room />
        <Room />
      </>,
      { wrapper },
    );
    await run(50);
    expect(page.getAllByText("3410")).toHaveLength(2);
    expect(fake.connections).toHaveLength(1);
    expect(fake.subs(DROP)).toBe(1);
  });

  it("re-renders on a message, not on a clock tick or a pong", async () => {
    let renders = 0;
    renderHook(
      () => {
        renders += 1;
        return useLiveDrop(DROP);
      },
      { wrapper },
    );
    await run(50);
    const settled = renders;
    await run(10_000); // five pings and pongs, a stale timer re-armed each time
    expect(renders).toBe(settled);
    fake.push(story.bid(3411, 2201));
    await run(10);
    expect(renders).toBe(settled + 1);
  });

  it("opens nothing without a drop id, and unsubs a second after unmount", async () => {
    const none = renderHook(() => useLiveDrop(null), { wrapper });
    await run(50);
    expect(none.result.current.status).toBeNull();
    expect(fake.connections).toHaveLength(0);
    const { unmount } = renderHook(() => useLiveDrop(DROP), { wrapper });
    await run(50);
    unmount();
    await run(1010);
    expect(fake.received.at(-1)).toEqual({ type: "unsub", dropId: DROP });
  });

  it("throws without a provider", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => renderHook(() => useLiveDrop(DROP))).toThrow(/LiveProvider/);
  });
});

describe("the window's signals", () => {
  it("back online, it reconnects at once instead of waiting out the backoff", async () => {
    fake.refuse(60_000);
    const { result } = renderHook(() => useLiveDrop(DROP), { wrapper });
    await run(8000); // attempts at 0, 0.5, 1.5, 3.5 and 7.5 s; the next would wait 8 s
    expect(fake.connections).toHaveLength(5);
    fake.refuse(0);
    window.dispatchEvent(new Event("online"));
    await run(50);
    expect(fake.connections).toHaveLength(6);
    expect(result.current.connection).toBe("live");
  });

  it("R3: after close 4409 neither online nor the page coming back reconnects (F05g)", async () => {
    const { result } = renderHook(() => useLiveDrop(DROP), { wrapper });
    await run(50);
    fake.drop(4409);
    await run(50);
    expect(result.current.stopped).toBe("replaced");
    window.dispatchEvent(new Event("online"));
    vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
    document.dispatchEvent(new Event("visibilitychange"));
    await run(60_000);
    expect(fake.connections).toHaveLength(1);
  });

  it("the page coming back to the front reconnects at once too", async () => {
    fake.refuse(60_000);
    renderHook(() => useLiveDrop(DROP), { wrapper });
    await run(8000);
    fake.refuse(0);
    vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
    document.dispatchEvent(new Event("visibilitychange"));
    await run(50);
    expect(fake.connections).toHaveLength(6);
  });

  it("Q7: a device that goes offline reads offline at once, and live data stays live", async () => {
    const { result } = renderHook(() => useLiveDrop(DROP), { wrapper });
    await run(50);
    const onLine = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    act(() => {
      window.dispatchEvent(new Event("offline"));
    });
    // Fresh data beats the device's word: pongs still arrive.
    expect(result.current.connection).toBe("live");
    fake.silence();
    onLine.mockReturnValue(true);
    await run(3100);
    expect(result.current.connection).toBe("stale");
    // Stale, then the device reports offline: the `offline` event alone moves it (no timer runs).
    onLine.mockReturnValue(false);
    act(() => {
      window.dispatchEvent(new Event("offline"));
    });
    expect(result.current.connection).toBe("offline");
  });

  it("P1: while the page is hidden a lost socket isn't retried; coming back reconnects at once", async () => {
    const { result } = renderHook(() => useLiveDrop(DROP), { wrapper });
    await run(50);
    const visibility = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    fake.drop();
    await run(30_000);
    expect(fake.connections).toHaveLength(1);
    visibility.mockReturnValue("visible");
    document.dispatchEvent(new Event("visibilitychange"));
    await run(50);
    expect(fake.connections).toHaveLength(2);
    expect(result.current.connection).toBe("live");
  });

  it("D5/P1b, F76: a page hidden past its hold (5 min: the drop is live) closes its socket; visible again, a new ticket, socket and sub", async () => {
    const { result } = renderHook(() => useLiveDrop(DROP), { wrapper });
    await run(50);
    const visibility = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    document.dispatchEvent(new Event("visibilitychange"));
    await run(LIVE_TIMING.hiddenHoldMs - 100);
    expect(fake.connections.map((c) => c.state)).toEqual(["open"]);
    await run(200);
    expect(fake.connections.map((c) => c.state)).toEqual(["closed"]);
    // Nothing while hidden: no ticket, no socket, no ping.
    const pings = fake.received.filter((m) => m.type === "ping").length;
    await run(60_000);
    expect(fake.connections).toHaveLength(1);
    expect(fake.received.filter((m) => m.type === "ping")).toHaveLength(pings);
    expect(result.current.connection).toBe("stale");
    visibility.mockReturnValue("visible");
    document.dispatchEvent(new Event("visibilitychange"));
    await run(50);
    expect(fake.connections).toHaveLength(2);
    expect(fake.connections[1]!.ticket).not.toBe(fake.connections[0]!.ticket);
    expect(fake.subs(DROP)).toBe(2);
    expect(result.current.connection).toBe("live");
  });

  it("D5, F76: back to the front within the hold keeps the socket, and each time it hides counts from then", async () => {
    renderHook(() => useLiveDrop(DROP), { wrapper });
    await run(50);
    const visibility = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    const flip = (state: "hidden" | "visible") => {
      visibility.mockReturnValue(state);
      document.dispatchEvent(new Event("visibilitychange"));
    };
    flip("hidden");
    await run(20_000);
    flip("visible");
    await run(5000);
    flip("hidden"); // 25 s after the first hide
    await run(LIVE_TIMING.hiddenHoldMs - 1000); // past 5 min from the first: still within the hold of the second
    expect(fake.connections.map((c) => c.state)).toEqual(["open"]);
    await run(1100);
    expect(fake.connections.map((c) => c.state)).toEqual(["closed"]);
  });

  it("D5 (review P2), F76: a live drop followed while the page is already hidden closes its socket at the hold", async () => {
    const visibility = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    renderHook(() => useLiveDrop(DROP), { wrapper });
    await run(50);
    expect(fake.connections.map((c) => c.state)).toEqual(["open"]);
    await run(LIVE_TIMING.hiddenHoldMs - 1000);
    expect(fake.connections.map((c) => c.state)).toEqual(["open"]);
    await run(1000);
    expect(fake.connections.map((c) => c.state)).toEqual(["closed"]);
    visibility.mockReturnValue("visible");
    document.dispatchEvent(new Event("visibilitychange"));
    await run(50);
    expect(fake.connections.map((c) => c.state)).toEqual(["closed", "open"]);
  });

  it("L1: while hidden, nothing reconnects — not `online`, not a backoff timer armed before the hide", async () => {
    const { result } = renderHook(() => useLiveDrop(DROP), { wrapper });
    await run(50);
    const visibility = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    document.dispatchEvent(new Event("visibilitychange"));
    await run(LIVE_TIMING.hiddenHoldMs + 100); // the hidden close (F76: the drop is live, so its hold)
    window.dispatchEvent(new Event("online")); // a 3G flap behind telebirr
    await run(60_000);
    expect(fake.connections.map((c) => c.state)).toEqual(["closed"]);

    // Visible, then a lost socket schedules a reconnect, and the page hides before it fires.
    visibility.mockReturnValue("visible");
    document.dispatchEvent(new Event("visibilitychange"));
    await run(50);
    expect(fake.connections).toHaveLength(2);
    fake.drop();
    await run(10);
    visibility.mockReturnValue("hidden");
    document.dispatchEvent(new Event("visibilitychange"));
    await run(60_000);
    expect(fake.connections).toHaveLength(2);
    visibility.mockReturnValue("visible");
    document.dispatchEvent(new Event("visibilitychange"));
    await run(50);
    expect(fake.connections).toHaveLength(3);
    expect(result.current.connection).toBe("live");
  });

  it("L3: a Retry-After still holds after the last follower left and a new one came", async () => {
    client.close();
    let calls = 0;
    client = createLiveClient({
      api: createApiClient({
        baseUrl: MOCK_BASE_URL,
        getToken: () => "mock-access-1",
        fetch: async () =>
          ++calls === 1
            ? Response.json(
                { type: "about:blank", title: "Busy", status: 503, code: "INTERNAL" },
                {
                  status: 503,
                  headers: { "Content-Type": "application/problem+json", "Retry-After": "10" },
                },
              )
            : Response.json({
                ticket: "t-2",
                url: FAKE_LIVE_URL,
                expiresAt: new Date(Date.now() + 60_000).toISOString(),
              }),
      }),
      WebSocket: fake.WebSocket,
      random: () => 0,
    });
    const first = renderHook(() => useLiveDrop(DROP), { wrapper });
    await run(100);
    first.unmount();
    await run(2000); // the 1 s linger: the last channel goes, and so does the socket
    renderHook(() => useLiveDrop(DROP), { wrapper });
    await run(5000);
    expect(calls).toBe(1);
    await run(3000);
    expect(calls).toBe(2);
  });

  it("C3: a busy 503's Retry-After holds even when the device comes back online meanwhile", async () => {
    client.close();
    let calls = 0;
    client = createLiveClient({
      api: createApiClient({
        baseUrl: MOCK_BASE_URL,
        getToken: () => "mock-access-1",
        fetch: async () =>
          ++calls === 1
            ? Response.json(
                { type: "about:blank", title: "Busy", status: 503, code: "INTERNAL" },
                {
                  status: 503,
                  headers: { "Content-Type": "application/problem+json", "Retry-After": "4" },
                },
              )
            : Response.json({
                ticket: "t-2",
                url: FAKE_LIVE_URL,
                expiresAt: new Date(Date.now() + 60_000).toISOString(),
              }),
      }),
      WebSocket: fake.WebSocket,
      random: () => 0,
    });
    const { result } = renderHook(() => useLiveDrop(DROP), { wrapper });
    await run(1000);
    expect(calls).toBe(1);
    // `online` retries at once — but not before the server said it could take one.
    window.dispatchEvent(new Event("online"));
    await run(2000);
    expect(calls).toBe(1);
    await run(1000);
    expect(calls).toBe(2);
    await run(50);
    expect(result.current.connection).toBe("live");
  });

  it("L9: coming back to the front pings at once on a socket that slept (F76: none while hidden)", async () => {
    renderHook(() => useLiveDrop(DROP), { wrapper });
    await run(500);
    const pings = () => fake.received.filter((m) => m.type === "ping").length;
    const visibility = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    document.dispatchEvent(new Event("visibilitychange"));
    const before = pings();
    await run(20_000);
    expect(pings()).toBe(before);
    visibility.mockReturnValue("visible");
    document.dispatchEvent(new Event("visibilitychange"));
    await run(10);
    expect(pings()).toBe(before + 1);
  });
});

describe("hydration (Q5)", () => {
  it("the server render gets the prerendered connecting view, even with live data in the client", async () => {
    const stop = client.subscribe(DROP, () => {});
    await run(50);
    expect(client.view(DROP).connection).toBe("live");
    function Room() {
      const { connection, snapshot } = useLiveDrop(DROP);
      return (
        <p>
          {connection} {snapshot?.seq ?? "none"}
        </p>
      );
    }
    const html = renderToString(
      <LiveProvider client={client}>
        <Room />
      </LiveProvider>,
    );
    expect(html).toContain("connecting");
    expect(html).toContain("none");
    stop();
  });
});

describe("a closed client (F05c)", () => {
  it("useLiveDrop on a closed client opens nothing and adds no window listeners (F05c)", async () => {
    client.close();
    const onWindow = vi.spyOn(window, "addEventListener");
    const onDocument = vi.spyOn(document, "addEventListener");
    const { result } = renderHook(() => useLiveDrop(DROP), { wrapper });
    await run(5000);
    const added = [...onWindow.mock.calls, ...onDocument.mock.calls].map(([type]) => type);
    for (const type of ["online", "offline", "visibilitychange"]) expect(added).not.toContain(type);
    expect(mock.log.filter((entry) => entry.op === "POST /live/ticket")).toHaveLength(0);
    expect(fake.connections).toHaveLength(0);
    expect(result.current).toMatchObject({ connection: "connecting", snapshot: null });
    onWindow.mockRestore();
    onDocument.mockRestore();
  });

  it("close() removes the window listeners a followed client added (F05c)", async () => {
    renderHook(() => useLiveDrop(DROP), { wrapper });
    await run(50);
    const onWindow = vi.spyOn(window, "removeEventListener");
    const onDocument = vi.spyOn(document, "removeEventListener");
    client.close();
    const removed = [...onWindow.mock.calls, ...onDocument.mock.calls].map(([type]) => type);
    expect(removed).toEqual(expect.arrayContaining(["online", "offline", "visibilitychange"]));
    onWindow.mockRestore();
    onDocument.mockRestore();
  });

  it("hidden for 30 s during a ticket request aborts it; visible again asks for a new one (F05c)", async () => {
    const requests: Request[] = [];
    client = createLiveClient({
      api: createApiClient({
        baseUrl: MOCK_BASE_URL,
        getToken: () => "mock-access-1",
        fetch: (request) =>
          new Promise<Response>((_resolve, reject) => {
            requests.push(request);
            request.signal.addEventListener("abort", () =>
              reject(new DOMException("The operation was aborted.", "AbortError")),
            );
          }),
      }),
      WebSocket: fake.WebSocket,
      random: () => 0,
      // A sign-in that takes its time: the ticket request waits on it, so it is still in flight at the hidden close.
      waitForSession: () => (working ? new Promise(() => {}) : null),
    });
    let working = true;
    const visibility = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    client.subscribe(DROP, () => {}); // followed while hidden: 30 s of grace (no drop known to be running)
    await run(29_990);
    expect(requests).toHaveLength(1);
    expect(requests[0]!.signal.aborted).toBe(false);
    await run(20); // 30 s hidden
    expect(requests[0]!.signal.aborted).toBe(true);
    working = false;
    visibility.mockReturnValue("visible");
    document.dispatchEvent(new Event("visibilitychange"));
    await run(20);
    expect(requests).toHaveLength(2);
    visibility.mockRestore();
  });
});

describe("hidden or back online while the session works on a token (F05d L5)", () => {
  /** A client whose ticket waits for a token until the test settles it. */
  function waitingForToken() {
    client.close();
    let settle = () => {};
    let working = true;
    const work = new Promise<void>((resolve) => {
      settle = () => {
        working = false;
        resolve();
      };
    });
    const counts = { attempts: 0, sent: 0 };
    client = createLiveClient({
      api: createApiClient({
        baseUrl: MOCK_BASE_URL,
        getToken: async () => {
          counts.attempts += 1;
          await work;
          return "t";
        },
        fetch: async (request) => {
          if (request.signal.aborted) throw new DOMException("aborted", "AbortError");
          counts.sent += 1;
          return Response.json({
            ticket: `t-${counts.sent}`,
            url: FAKE_LIVE_URL,
            expiresAt: new Date(Date.now() + 60_000).toISOString(),
          });
        },
      }),
      WebSocket: fake.WebSocket,
      random: () => 0,
      waitForSession: () => (working ? work : null),
    });
    return { counts, settle };
  }

  it("hidden, then online, during a session wait: one attempt, and it connects", async () => {
    const { counts, settle } = waitingForToken();
    const { result } = renderHook(() => useLiveDrop(DROP), { wrapper });
    await run(5000);
    const visibility = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    document.dispatchEvent(new Event("visibilitychange"));
    window.dispatchEvent(new Event("online"));
    await run(3000);
    visibility.mockReturnValue("visible");
    document.dispatchEvent(new Event("visibilitychange"));
    window.dispatchEvent(new Event("online"));
    await run(5000);
    expect(counts).toEqual({ attempts: 1, sent: 0 });
    expect(result.current.connection).toBe("connecting");
    settle();
    await run(50);
    expect(counts).toEqual({ attempts: 1, sent: 1 });
    expect(result.current.connection).toBe("live");
    visibility.mockRestore();
  });

  it("hidden for 30 s during a session wait: the attempt ends, and the wait's end sends and times nothing", async () => {
    const { counts, settle } = waitingForToken();
    client.subscribe(DROP, () => {});
    await run(5000);
    const visibility = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    document.dispatchEvent(new Event("visibilitychange"));
    await run(30_000);
    expect(vi.getTimerCount()).toBe(0);
    settle();
    await run(0);
    expect(counts.sent).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
    visibility.mockRestore();
  });
});

describe("useLiveResync (F07a)", () => {
  it("asks the followed drop's channel for a fresh snapshot: one more sub; stable; nothing for no drop", async () => {
    const { result, rerender } = renderHook(
      () => ({ live: useLiveDrop(DROP), resync: useLiveResync(DROP), none: useLiveResync(null) }),
      { wrapper },
    );
    await run(50);
    expect(fake.subs(DROP)).toBe(1);
    const first = result.current.resync;
    rerender();
    expect(result.current.resync).toBe(first);
    act(() => result.current.none());
    await run(50);
    expect(fake.subs(DROP)).toBe(1);
    act(() => result.current.resync());
    await run(50);
    expect(fake.subs(DROP)).toBe(2);
    expect(result.current.live.snapshot?.seq).toBe(3410);
  });
});
