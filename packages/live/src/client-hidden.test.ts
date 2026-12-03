// @vitest-environment jsdom
// F66b item 7 (was F57d): the live client and a hidden page — a return under 30 s keeps a socket that answers its
// pings (no ticket, no new socket); one that stops answering is still replaced; visible again, the 2 s cadence's
// timers come back at once. The page is hidden and shown as the browser says it (`document.visibilityState`).
import { MOCK_BASE_URL, createApiClient } from "@drop/api";
import { setupMockServer } from "@drop/api/mocks/node";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { LIVE_TIMING, createLiveClient, type LiveClient } from "./client";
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
  setVisibility("visible");
  for (const client of clients) client.close();
  clients = [];
  vi.useRealTimers();
  mock.reset();
});

function setup() {
  const fake = createFakeLive({ validateClient: createSchemaValidator("ClientMessage") });
  const client = createLiveClient({
    api: createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => "mock-access-1" }),
    WebSocket: fake.WebSocket,
    validate: createSchemaValidator(),
    random: () => 0,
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
});
