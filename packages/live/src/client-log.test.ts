// F62: the live client's opt-in log (drop-backend's B30a) — a cause on every close, the server's code and reason, each
// ticket's outcome, pongs over 1 s, and nothing secret in any entry. The timing rules are client.test.ts's: these tests
// only read what each path records.
import { MOCK_BASE_URL, createApiClient } from "@drop/api";
import { setupMockServer } from "@drop/api/mocks/node";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { LIVE_TIMING, createLiveClient, type LiveClient } from "./client";
import type { LiveLogEntry } from "./diagnostics";
import {
  FAKE_LIVE_URL,
  createFakeLive,
  disconnectScript,
  liveStory,
  silentScript,
  type FakeLiveOptions,
} from "./testing";
import { createSchemaValidator } from "./validate";

const DROP = "d0000000-0000-4000-8000-0000000a1700";
const TOKEN = "mock-access-1";
const mock = setupMockServer({ liveUrl: FAKE_LIVE_URL });
beforeAll(() => mock.listen());
afterAll(() => mock.close());
let clients: LiveClient[] = [];
const START = Date.UTC(2026, 11, 4, 15, 0, 0);
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(START);
});
afterEach(() => {
  for (const client of clients) client.close();
  clients = [];
  vi.useRealTimers();
  mock.reset();
});

type Ticketing = { fetch?: (input: Request) => Promise<Response> };

function setup(fakeOptions: FakeLiveOptions = {}, { fetch }: Ticketing = {}) {
  const fake = createFakeLive({
    validateClient: createSchemaValidator("ClientMessage"),
    ...fakeOptions,
  });
  const entries: LiveLogEntry[] = [];
  const client = createLiveClient({
    api: createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => TOKEN, fetch }),
    WebSocket: fake.WebSocket,
    validate: createSchemaValidator(),
    random: () => 0,
    log: (entry) => entries.push(entry),
  });
  clients.push(client);
  const story = liveStory({ dropId: DROP, startedAtMs: fake.serverNow() - 2_200_000 });
  return { fake, client, story, entries };
}

const run = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const closes = (entries: LiveLogEntry[]) => entries.filter((entry) => entry.kind === "close");
const kinds = (entries: LiveLogEntry[]) => entries.map((entry) => entry.kind);
/** A room's snapshot for the first sub, and another for the next. */
const roomScript = (story: ReturnType<typeof liveStory>) => ({
  name: "room",
  dropId: DROP,
  subReplies: [
    { messages: [story.snapshot(3410, 2200)] },
    { messages: [story.snapshot(3420, 2230)] },
  ],
  steps: [],
});

describe("F62: a cause on every close", () => {
  it("open-timeout: a handshake that never opens, closed after 6 s, never having lived", async () => {
    const { fake, client, story, entries } = setup();
    fake.play(roomScript(story));
    fake.hang(5000);
    client.subscribe(DROP, () => {});
    await run(LIVE_TIMING.openTimeoutMs + 10);
    expect(closes(entries)).toEqual([
      expect.objectContaining({
        cause: "open-timeout",
        code: 4000,
        reason: "replaced",
        livedMs: null,
      }),
    ]);
    await run(LIVE_TIMING.backoffMs[0] + 50);
    expect(kinds(entries).filter((kind) => kind === "open")).toHaveLength(1);
  });

  it("snapshot-wait: a sub unanswered for 5 s replaces the socket after 5 s open", async () => {
    const { fake, client, story, entries } = setup();
    fake.play({
      name: "lost sub",
      dropId: DROP,
      subReplies: [
        { delayMs: 60_000, messages: [story.snapshot(3410, 2200)] },
        { messages: [story.snapshot(3411, 2206)] },
      ],
      steps: [],
    });
    client.subscribe(DROP, () => {});
    await run(LIVE_TIMING.snapshotWaitMs + 10);
    const [close] = closes(entries);
    expect(close).toMatchObject({ cause: "snapshot-wait", code: 4000, reason: "replaced" });
    expect(close?.kind === "close" && close.livedMs).toBe(LIVE_TIMING.snapshotWaitMs);
  });

  it("pongs-missed: a running drop's socket gone quiet, replaced once two pings in a row go unanswered", async () => {
    const { fake, client, story, entries } = setup();
    fake.play(silentScript(story));
    client.subscribe(DROP, () => {});
    await run(10_000);
    expect(closes(entries)[0]).toMatchObject({
      cause: "pongs-missed",
      code: 4000,
      reason: "replaced",
    });
  });

  it("silent: a lifecycle-only sub's socket (5 s pings) with nothing at all for 9 s", async () => {
    const { fake, client, entries } = setup();
    fake.play({ name: "home-card", dropId: DROP, subReplies: [{ messages: [] }], steps: [] });
    client.subscribe(DROP, () => {}, { lifecycleOnly: true });
    await run(1000);
    fake.silence();
    await run(15_000);
    expect(closes(entries)[0]).toMatchObject({ cause: "silent", code: 4000, reason: "replaced" });
  });

  it("done: the last follower gone, or close(): a normal close with how long it lived", async () => {
    const { fake, client, story, entries } = setup();
    fake.play(roomScript(story));
    client.subscribe(DROP, () => {});
    await run(2000);
    client.close();
    const [close] = closes(entries);
    expect(close).toMatchObject({ cause: "done", code: 1000, reason: "done" });
    expect(close?.kind === "close" && close.livedMs).toBeGreaterThan(1500);
  });

  it("a server close records its code and reason: a cut's 1006, B30's 1013 with its text, 4409", async () => {
    const { fake, client, story, entries } = setup();
    fake.play({
      ...roomScript(story),
      subReplies: [1, 2, 3].map((n) => ({ messages: [story.snapshot(3410 + n, 2200 + n)] })),
    });
    client.subscribe(DROP, () => {});
    await run(4000); // healthy, so each reconnect starts at the first step
    fake.drop();
    await run(LIVE_TIMING.backoffMs[0] + 4000);
    fake.drop(1013, "Try again later");
    await run(LIVE_TIMING.backoffMs[0] + 4000);
    fake.drop(4409);
    await run(100);
    expect(closes(entries)).toEqual([
      expect.objectContaining({ cause: "server-close", code: 1006, reason: "" }),
      expect.objectContaining({ cause: "server-close", code: 1013, reason: "Try again later" }),
      expect.objectContaining({ cause: "server-close", code: 4409, reason: "" }),
    ]);
    for (const close of closes(entries)) {
      expect(close.kind === "close" && close.livedMs).toBeGreaterThan(3900); // opened a moment after the start
    }
  });
});

describe("F62: tickets, opens and pongs", () => {
  it("each ticket's outcome: its status, or NETWORK when no answer came; each open", async () => {
    const answers: (() => Promise<Response>)[] = [
      async () =>
        Response.json(
          { type: "about:blank", title: "FORBIDDEN", status: 403, code: "FORBIDDEN" },
          { status: 403, headers: { "Content-Type": "application/problem+json" } },
        ),
      () => Promise.reject(new TypeError("Failed to fetch")),
      async () =>
        Response.json({
          ticket: "t-3",
          url: FAKE_LIVE_URL,
          expiresAt: new Date(Date.now() + 60_000).toISOString(),
        }),
    ];
    let calls = 0;
    const { fake, client, story, entries } = setup({}, { fetch: () => answers[calls++]!() });
    fake.play(roomScript(story));
    client.subscribe(DROP, () => {});
    await run(500 + 1000 + 100);
    expect(entries.filter((entry) => entry.kind === "ticket")).toEqual([
      expect.objectContaining({ status: 403 }),
      expect.objectContaining({ status: "NETWORK" }),
      expect.objectContaining({ status: 200 }),
    ]);
    expect(kinds(entries).filter((kind) => kind !== "pong")).toEqual([
      "ticket",
      "ticket",
      "ticket",
      "open",
    ]);
    // Stamped with the clock at each step (fake time: the ticket answers at once, the retries after 0.5 s and 1 s).
    expect(entries.slice(0, 3).map((entry) => entry.at - START)).toEqual([0, 500, 1500]);
    expect(entries[3]!.at - START).toBeGreaterThanOrEqual(1500); // the socket opens a moment later
  });

  it("a ticket we stopped waiting for: TIMEOUT after 10 s unanswered, ABORTED when the client let it go (reviews L3, Q3)", async () => {
    /** A ticket request that never answers, until it is aborted. */
    const hang = (request: Request) =>
      new Promise<Response>((_, reject) =>
        request.signal.addEventListener("abort", () =>
          reject(new DOMException("aborted", "AbortError")),
        ),
      );
    const slow = setup({}, { fetch: hang });
    slow.client.subscribe(DROP, () => {});
    await run(LIVE_TIMING.ticketTimeoutMs + 10);
    expect(slow.entries.filter((entry) => entry.kind === "ticket")).toEqual([
      expect.objectContaining({ status: "TIMEOUT" }),
    ]);

    const left = setup({}, { fetch: hang });
    left.client.subscribe(DROP, () => {});
    await run(100);
    left.client.close();
    await run(10);
    expect(left.entries.filter((entry) => entry.kind === "ticket")).toEqual([
      expect.objectContaining({ status: "ABORTED" }),
    ]);
  });

  it("a pong over 1 s is logged with its round trip; one under it isn't", async () => {
    const slow = setup({ latencyMs: () => 600 });
    slow.fake.play(roomScript(slow.story));
    slow.client.subscribe(DROP, () => {});
    await run(3000);
    const pongs = slow.entries.filter((entry) => entry.kind === "pong");
    expect(pongs.length).toBeGreaterThan(0);
    expect(pongs[0]).toMatchObject({ rttMs: 1200 });

    const quick = setup({ latencyMs: () => 400 });
    quick.fake.play(roomScript(quick.story));
    quick.client.subscribe(DROP, () => {});
    await run(3000);
    expect(quick.entries.filter((entry) => entry.kind === "pong")).toEqual([]);
    expect(kinds(quick.entries)).toContain("open");
  });
});

describe("F62: a log that throws (review L2)", () => {
  it("never stops a server close's reconnect or the room", async () => {
    const fake = createFakeLive({ validateClient: createSchemaValidator("ClientMessage") });
    const client = createLiveClient({
      api: createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => TOKEN }),
      WebSocket: fake.WebSocket,
      random: () => 0,
      log: () => {
        throw new Error("a broken log");
      },
    });
    clients.push(client);
    const story = liveStory({ dropId: DROP, startedAtMs: fake.serverNow() - 2_200_000 });
    fake.play(roomScript(story));
    client.subscribe(DROP, () => {});
    await run(4000);
    fake.drop();
    await run(LIVE_TIMING.backoffMs[0] + 100);
    expect(fake.connections).toHaveLength(2);
    expect(client.view(DROP).connection).toBe("live");
  });
});

describe("F62: nothing secret in the log (scope 2)", () => {
  it("no entry holds a ticket, token, socket URL, phone number, handle or balance: only the log's own fields", async () => {
    const { fake, client, story, entries } = setup({ latencyMs: () => 600 });
    fake.play(disconnectScript(story));
    client.subscribe(DROP, () => {});
    await run(12_000);
    client.close();
    expect(fake.connections.length).toBeGreaterThan(1);
    expect(kinds(entries)).toEqual(expect.arrayContaining(["ticket", "open", "close", "pong"]));
    const allowed = new Set([
      "at",
      "kind",
      "cause",
      "code",
      "reason",
      "livedMs",
      "status",
      "rttMs",
      // F76: a stale stretch names its drop (an id, never the user's or a bidder's); the log's chunk adds the times.
      "dropId",
      "staleMs",
      "lagMs",
    ]);
    const text = JSON.stringify(entries);
    for (const entry of entries) {
      for (const [key, value] of Object.entries(entry)) {
        expect(allowed.has(key), key).toBe(true);
        expect(["string", "number"].includes(typeof value) || value === null, key).toBe(true);
      }
    }
    for (const connection of fake.connections) {
      expect(connection.ticket).toBeTruthy();
      expect(text).not.toContain(connection.ticket!);
      expect(text).not.toContain(connection.url);
    }
    expect(text).not.toContain(TOKEN);
    expect(text).not.toMatch(/ticket=|ws:\/\/|wss:\/\//);
    expect(text).not.toMatch(/Meron_19|Selam_42/);
    expect(text).not.toMatch(/\+?251\d|\b0[79]\d{8}\b/);
    expect(text).not.toMatch(/santim|balance/i);
  });
});
