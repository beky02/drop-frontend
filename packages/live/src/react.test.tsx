// @vitest-environment jsdom
// useLiveDrop in a browser-like page: one socket for every component, re-renders on messages only, and the
// window's online / offline / visibility events.
import { MOCK_BASE_URL, createApiClient } from "@drop/api";
import { setupMockServer } from "@drop/api/mocks/node";
import { act, render, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createLiveClient, type LiveClient } from "./client";
import { LiveProvider, useLiveDrop } from "./react";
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
    api: createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => null }),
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

  it("a device that says it is offline reads offline, even with data on screen", async () => {
    const { result } = renderHook(() => useLiveDrop(DROP), { wrapper });
    await run(50);
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    await run(3000); // quiet: the socket's pongs are ignored by no one, but the drop hears nothing new
    act(() => {
      window.dispatchEvent(new Event("offline"));
    });
    expect(result.current.connection).toBe("live"); // pongs still arrive: data is fresh
    fake.silence();
    await run(3100);
    expect(result.current.connection).toBe("offline");
  });
});
