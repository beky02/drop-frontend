// @vitest-environment jsdom
// F66b item 7 (was F57d): the live client and a hidden page — a return under 30 s keeps a socket that answers its
// pings (no ticket, no new socket); one that stops answering is still replaced; visible again, the 2 s cadence's
// timers come back at once. The page is hidden and shown as the browser says it (`document.visibilityState`).
import { MOCK_BASE_URL, createApiClient } from "@drop/api";
import { setupMockServer } from "@drop/api/mocks/node";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { LIVE_TIMING, createLiveClient, type LiveClient } from "./client";
import type { LiveLogEntry } from "./diagnostics";
import { FAKE_LIVE_URL, createFakeLive, liveStory } from "./testing";
import { createSchemaValidator } from "./validate";

const DROP = "d0000000-0000-4000-8000-0000000a1700";
const mock = setupMockServer({ liveUrl: FAKE_LIVE_URL });
beforeAll(() => mock.listen());
afterAll(() => mock.close());

let clients: LiveClient[] = [];
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(Date.UTC(2026, 10, 21, 17, 36, 40));
});
afterEach(() => {
  // The clients first: a test that fails while hidden must not reconnect during teardown (review Q7).
  for (const client of clients) client.close();
  clients = [];
  setVisibility("visible");
  vi.useRealTimers();
  mock.reset();
});

function setup(log?: (entry: LiveLogEntry) => void) {
  const fake = createFakeLive({ validateClient: createSchemaValidator("ClientMessage") });
  const client = createLiveClient({
    api: createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => "mock-access-1" }),
    WebSocket: fake.WebSocket,
    validate: createSchemaValidator(),
    random: () => 0,
    log,
  });
  clients.push(client);
  const story = liveStory({ dropId: DROP, startedAtMs: fake.serverNow() - 2_200_000 });
  return { fake, client, story };
}

/** The page hidden or shown, as the browser says it. */
function setVisibility(state: "hidden" | "visible") {
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state });
  document.dispatchEvent(new Event("visibilitychange"));
}

const run = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const tickets = () => mock.log.filter((entry) => entry.op === "POST /live/ticket").length;
const pings = (fake: ReturnType<typeof createFakeLive>) =>
  fake.received.filter((message) => message.type === "ping").length;

describe("a short hide keeps a quiet socket (F66b, F57d)", () => {
  it("Home's lifecycle-only card of a live drop, hidden 20 s and back: the same socket, no new ticket", async () => {
    const { fake, client } = setup();
    fake.play({ name: "home-card", dropId: DROP, subReplies: [{ messages: [] }], steps: [] });
    client.subscribe(DROP, () => {}, { lifecycleOnly: true });
    await run(1000);
    const before = tickets();
    expect(fake.connections).toHaveLength(1);
    setVisibility("hidden");
    await run(20_000);
    setVisibility("visible");
    await run(3000);
    expect(fake.connections).toHaveLength(1);
    expect(fake.connections[0]!.state).toBe("open");
    expect(tickets() - before).toBe(0);
  });

  it("a running drop's full sub, hidden 20 s and back: the same socket, no new ticket", async () => {
    const { fake, client, story } = setup();
    fake.play({
      name: "room",
      dropId: DROP,
      subReplies: [{ messages: [story.snapshot(3410, 2200)] }],
      steps: [],
    });
    client.subscribe(DROP, () => {});
    await run(1000);
    const before = tickets();
    setVisibility("hidden");
    await run(20_000);
    setVisibility("visible");
    await run(3000);
    expect(fake.connections).toHaveLength(1);
    expect(tickets() - before).toBe(0);
  });

  it("F76: a socket that stops answering while hidden isn't replaced (no app ping, no replace while hidden); the return finds it within 5 s, then one ticket", async () => {
    const { fake, client, story } = setup();
    fake.play({
      name: "room",
      dropId: DROP,
      subReplies: [{ messages: [story.snapshot(3410, 2200)] }],
      steps: [],
    });
    client.subscribe(DROP, () => {});
    await run(1000);
    const before = tickets();
    setVisibility("hidden");
    fake.silence();
    // Before F76: replaced within 15 s while hidden. Now the server's protocol ping closes a dead socket; the client
    // waits for the return.
    await run(60_000);
    expect(fake.connections[0]!.state).toBe("open");
    expect(fake.connections).toHaveLength(1);
    expect(tickets() - before).toBe(0);
    setVisibility("visible");
    await run(LIVE_TIMING.returnCheckMs + 1000);
    expect(fake.connections[0]!.state).not.toBe("open");
    expect(fake.connections).toHaveLength(2);
    expect(fake.connections[1]!.state).toBe("open");
    expect(tickets() - before).toBe(1);
  });

  it("visible again: the 2 s cadence at once, and a socket silent from then on replaced within the 6 s replace", async () => {
    const { fake, client, story } = setup();
    fake.play({
      name: "room",
      dropId: DROP,
      subReplies: [{ messages: [story.snapshot(3410, 2200)] }],
      steps: [],
    });
    client.subscribe(DROP, () => {});
    await run(1000);
    setVisibility("hidden");
    await run(12_000);
    const at = pings(fake);
    setVisibility("visible");
    await run(100);
    expect(pings(fake) - at).toBe(1); // the return's own ping, at once
    await run(6000);
    expect(pings(fake) - at).toBe(4); // then every 2 s
    fake.silence();
    await run(6_500); // the visible cadence's 6 s replace (the slow cadence's slack gone)
    expect(fake.connections[0]!.state).not.toBe("open");
    expect(fake.connections).toHaveLength(2); // one replacement (review Q7)
  });

  it("a socket that dies just before the return reads stale within the visible cadence's 3 s, not the slow one's 6 s (F57d scope 1; review L1)", async () => {
    const { fake, client, story } = setup();
    fake.play({
      name: "room",
      dropId: DROP,
      subReplies: [{ messages: [story.snapshot(3410, 2200)] }],
      steps: [],
    });
    client.subscribe(DROP, () => {});
    await run(1000);
    setVisibility("hidden");
    await run(11_900); // a slow ping's pong lands about now
    fake.silence(); // then the network goes, unseen
    setVisibility("visible");
    await run(3100);
    expect(client.view(DROP).connection).toBe("stale");
  });
});

describe("F62: the log's hidden close, visibility and network", () => {
  it("a hide past its hold logs a hidden close (1000) after the hide; the page's visibility and network are logged", async () => {
    const entries: LiveLogEntry[] = [];
    const { fake, client, story } = setup((entry) => entries.push(entry));
    fake.play({
      name: "room",
      dropId: DROP,
      subReplies: [
        { messages: [story.snapshot(3410, 2200)] },
        { messages: [story.snapshot(3420, 2230)] },
      ],
      steps: [],
    });
    client.subscribe(DROP, () => {});
    await run(1000);
    window.dispatchEvent(new Event("offline"));
    window.dispatchEvent(new Event("online"));
    setVisibility("hidden");
    await run(LIVE_TIMING.hiddenHoldMs); // F76: the drop is live, so the socket is held 5 min
    setVisibility("visible");
    await run(1000);
    const kinds = entries.map((entry) => entry.kind).filter((kind) => kind !== "pong");
    expect(kinds).toEqual([
      "ticket",
      "open",
      "offline",
      "online",
      "hidden",
      "close",
      "visible",
      "ticket",
      "open",
    ]);
    const close = entries.find((entry) => entry.kind === "close");
    expect(close).toMatchObject({ cause: "hidden", code: 1000, reason: "hidden" });
    expect(close?.kind === "close" && close.livedMs).toBeGreaterThanOrEqual(
      LIVE_TIMING.hiddenHoldMs,
    );
  });
});
