// @vitest-environment jsdom
// F76: the socket's lifetime for 10,000 players, on the client's fake clock. Hidden: the socket is held 5 min while a
// followed drop runs or starts within 10 min (else 30 s), its room channels unsubscribed after 10 s and no app ping;
// back: `sub` again and a ping at once, the socket replaced if nothing answers in 5 s; the last screen gone: the socket
// stays 60 s; a failure the server caused: full jitter up to 30 s. Each rule's test is red on the timings before F76.
import { MOCK_BASE_URL, createApiClient } from "@drop/api";
import { setupMockServer } from "@drop/api/mocks/node";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { LIVE_TIMING, createLiveClient, type LiveClient } from "./client";
import type { LiveLogEntry } from "./diagnostics";
import type { LiveSocket } from "./socket";
import { FAKE_LIVE_URL, createFakeLive, liveStory, type LiveStory } from "./testing";
import { createSchemaValidator } from "./validate";
import type { ClientMessage } from "./ws-types";

const DROP = "d0000000-0000-4000-8000-0000000a1700";
const OTHER = "d0000000-0000-4000-8000-000000055000";
const mock = setupMockServer({ liveUrl: FAKE_LIVE_URL });
beforeAll(() => mock.listen());
afterAll(() => mock.close());

let clients: LiveClient[] = [];
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(Date.UTC(2026, 10, 21, 17, 36, 40));
});
afterEach(() => {
  for (const client of clients) client.close();
  clients = [];
  setVisibility("visible");
  vi.useRealTimers();
  mock.reset();
});

/** The page hidden or shown, as the browser says it. */
function setVisibility(state: "hidden" | "visible") {
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state });
  document.dispatchEvent(new Event("visibilitychange"));
}

const run = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const tickets = () => mock.log.filter((entry) => entry.op === "POST /live/ticket").length;

/**
 * A client on a fake server whose sockets are kept (to fire an old one's events by hand) and whose frames are timed
 * (the server's 1008 window). `random` is the backoff's jitter source.
 */
function setup({
  random = () => 0,
  fetch,
  latencyMs,
}: {
  random?: () => number;
  fetch?: typeof globalThis.fetch;
  latencyMs?: () => number;
} = {}) {
  const fake = createFakeLive({
    validateClient: createSchemaValidator("ClientMessage"),
    ...(latencyMs ? { latencyMs } : {}),
  });
  const sockets: LiveSocket[] = [];
  const sent: { at: number; message: ClientMessage }[] = [];
  class Kept extends fake.WebSocket {
    constructor(url: string) {
      super(url);
      sockets.push(this);
      const send = this.send.bind(this);
      this.send = (data: string) => {
        sent.push({ at: Date.now(), message: JSON.parse(data) as ClientMessage });
        send(data);
      };
    }
  }
  const entries: LiveLogEntry[] = [];
  const client = createLiveClient({
    api: createApiClient({
      baseUrl: MOCK_BASE_URL,
      getToken: () => "mock-access-1",
      ...(fetch ? { fetch } : {}),
    }),
    WebSocket: Kept,
    validate: createSchemaValidator(),
    random,
    log: (entry) => entries.push(entry),
  });
  clients.push(client);
  const count = (type: ClientMessage["type"]) =>
    sent.filter(({ message }) => message.type === type).length;
  const closes = () =>
    entries.flatMap((entry) => (entry.kind === "close" ? [`${entry.cause} ${entry.code}`] : []));
  return { fake, client, sockets, sent, count, closes, entries };
}

/** A LIVE drop's room: each `sub` answered with a snapshot, a newer one each time. */
function room(fake: ReturnType<typeof createFakeLive>, dropId = DROP): LiveStory {
  const story = liveStory({ dropId, startedAtMs: fake.serverNow() - 2_200_000 });
  fake.play({
    name: "room",
    dropId,
    subReplies: [
      { messages: [story.snapshot(3410, 2200)] },
      { messages: [story.snapshot(3420, 2330)] },
      { messages: [story.snapshot(3430, 2460)] },
    ],
    steps: [],
  });
  return story;
}

/** A SCHEDULED drop the user is in, starting `inMs` from now (the waiting room's snapshot). */
function waiting(fake: ReturnType<typeof createFakeLive>, inMs: number) {
  const story = liveStory({ dropId: DROP, startedAtMs: fake.serverNow() + inMs });
  fake.play({
    name: "waiting room",
    dropId: DROP,
    subReplies: [{ messages: [story.scheduled(-inMs / 1000)] }],
    steps: [],
  });
}

describe("rule 1: a hidden page holds its socket", () => {
  it("hidden 2 min while a followed drop is live: the same socket and no ticket; its unsub after 10 s and no ping while hidden; back, one sub and one ping, its fresh snapshot shown", async () => {
    const { fake, client, count } = setup();
    room(fake);
    client.subscribe(DROP, () => {});
    await run(1000);
    const before = tickets();
    const pings = count("ping");
    setVisibility("hidden");
    await run(LIVE_TIMING.parkAfterMs - 100);
    expect(count("unsub")).toBe(0); // a glance away sends nothing
    await run(200);
    expect(count("unsub")).toBe(1);
    expect(client.view(DROP).connection).toBe("stale"); // never the held room as live
    await run(120_000 - LIVE_TIMING.parkAfterMs);
    expect(count("ping")).toBe(pings);
    expect(fake.connections).toHaveLength(1);
    expect(fake.connections[0]!.state).toBe("open");
    setVisibility("visible");
    await run(100);
    expect(count("sub")).toBe(2);
    expect(count("ping")).toBe(pings + 1);
    expect(client.view(DROP).snapshot?.seq).toBe(3420);
    expect(client.view(DROP).connection).toBe("live");
    expect(fake.connections).toHaveLength(1);
    expect(tickets() - before).toBe(0);
  });

  it("back, the room's own resync in the same visibility event (F36's outbid while away) folds into the return's sub: one sub, not two", async () => {
    const { fake, client, count } = setup();
    room(fake);
    client.subscribe(DROP, () => {});
    await run(1000);
    // The room's handler, added after the client's (its effect runs once the drop is followed).
    const roomResync = () => document.visibilityState === "visible" && client.resync(DROP);
    document.addEventListener("visibilitychange", roomResync);
    try {
      setVisibility("hidden");
      await run(20_000);
      setVisibility("visible");
      await run(1000);
      expect(count("sub")).toBe(2);
      expect(client.view(DROP).connection).toBe("live");
    } finally {
      document.removeEventListener("visibilitychange", roomResync);
    }
  });

  it("back, the held room reads stale (the bid button off) until its fresh snapshot, though the pong comes first", async () => {
    const { fake, client } = setup();
    const story = liveStory({ dropId: DROP, startedAtMs: fake.serverNow() - 2_200_000 });
    fake.play({
      name: "room, a slow snapshot on return",
      dropId: DROP,
      subReplies: [
        { messages: [story.snapshot(3410, 2200)] },
        { messages: [story.snapshot(3420, 2330)], delayMs: 1500 },
      ],
      steps: [],
    });
    client.subscribe(DROP, () => {});
    await run(1000);
    setVisibility("hidden");
    await run(20_000);
    setVisibility("visible");
    await run(500); // the return's pong is in
    expect(client.view(DROP).connection).toBe("stale");
    expect(client.view(DROP).snapshot?.seq).toBe(3410);
    await run(1500);
    expect(client.view(DROP).connection).toBe("live");
    expect(client.view(DROP).snapshot?.seq).toBe(3420);
  });

  it("a waiting room 8 min before its start is held past 30 s, then let go at 5 min; one 20 min away goes at 30 s", async () => {
    const soon = setup();
    waiting(soon.fake, 8 * 60_000);
    soon.client.subscribe(DROP, () => {});
    await run(1000);
    setVisibility("hidden");
    await run(LIVE_TIMING.hiddenCloseAfterMs + 1000);
    expect(soon.fake.connections[0]!.state).toBe("open");
    await run(LIVE_TIMING.hiddenHoldMs - LIVE_TIMING.hiddenCloseAfterMs - 2000);
    expect(soon.fake.connections[0]!.state).toBe("open");
    await run(1500);
    expect(soon.fake.connections[0]!.state).not.toBe("open");
    expect(soon.closes()).toEqual(["hidden 1000"]);
    setVisibility("visible");
    soon.client.close();

    const later = setup();
    waiting(later.fake, 20 * 60_000);
    later.client.subscribe(DROP, () => {});
    await run(1000);
    setVisibility("hidden");
    await run(LIVE_TIMING.hiddenCloseAfterMs + 100);
    expect(later.fake.connections[0]!.state).not.toBe("open");
    expect(later.closes()).toEqual(["hidden 1000"]);
  });

  it("a handshake still in flight when the page hides is abandoned at its open timeout all the same; back, a new attempt", async () => {
    const { fake, client, closes } = setup();
    room(fake);
    fake.hang(60_000);
    client.subscribe(DROP, () => {});
    await run(500); // the ticket is in, the socket hangs in CONNECTING
    setVisibility("hidden");
    await run(LIVE_TIMING.openTimeoutMs);
    expect(closes()).toEqual(["open-timeout 4000"]);
    expect(fake.connections).toHaveLength(1); // nothing retries while hidden
    fake.hang(0);
    setVisibility("visible");
    await run(500);
    expect(fake.connections).toHaveLength(2);
    expect(client.view(DROP).connection).toBe("live");
  });

  it("a drop the server refused (NOT_FOUND) isn't unsubscribed at the park: no frame spent on it (review Q2)", async () => {
    const { fake, client, count } = setup();
    fake.play({
      name: "unknown drop",
      dropId: DROP,
      subReplies: [
        {
          messages: [
            {
              type: "error",
              code: "NOT_FOUND",
              dropId: DROP,
              serverTime: new Date().toISOString(),
            },
          ],
        },
      ],
      steps: [],
    });
    client.subscribe(DROP, () => {});
    await run(1000);
    setVisibility("hidden");
    await run(LIVE_TIMING.parkAfterMs + 500);
    expect(count("unsub")).toBe(0);
  });

  it("a lifecycle-only follow stays subscribed while hidden: no unsub, and no sub again on return", async () => {
    const { fake, client, count } = setup();
    fake.play({ name: "home card", dropId: DROP, subReplies: [{ messages: [] }], steps: [] });
    client.subscribe(DROP, () => {}, { lifecycleOnly: true });
    await run(1000);
    setVisibility("hidden");
    await run(20_000);
    expect(count("unsub")).toBe(0);
    setVisibility("visible");
    await run(500);
    expect(count("sub")).toBe(1);
    expect(fake.connections).toHaveLength(1);
  });
});

describe("rule 2: the return checks the socket fast", () => {
  it("back after a hide: a socket that sends nothing within 5 s is replaced (logged as the return's); 4.9 s isn't yet", async () => {
    // A waiting room 8 min before its start: held while hidden, pinged every 5 s (so its pongs can't decide sooner).
    const { fake, client, closes } = setup();
    waiting(fake, 8 * 60_000);
    client.subscribe(DROP, () => {});
    await run(1000);
    setVisibility("hidden");
    await run(40_000);
    fake.silence(); // the network went while the page was away
    setVisibility("visible");
    await run(LIVE_TIMING.returnCheckMs - 100);
    expect(fake.connections[0]!.state).toBe("open");
    await run(200);
    expect(fake.connections[0]!.state).not.toBe("open");
    expect(closes()).toEqual(["return 4000"]);
  });

  it("a held socket whose close lands with the return (killed while frozen): the next socket's slow ticket isn't cut by a snapshot wait (review Q1)", async () => {
    let tickets = 0;
    const { fake, client, closes } = setup({
      // From the second ticket on, a slow 3G answer: 7 s.
      fetch: async () => {
        tickets += 1;
        if (tickets > 1) await new Promise((resolve) => setTimeout(resolve, 7000));
        return Response.json({
          ticket: `t-${tickets}`,
          url: FAKE_LIVE_URL,
          expiresAt: new Date(Date.now() + 60_000).toISOString(),
        });
      },
    });
    room(fake);
    client.subscribe(DROP, () => {});
    await run(1000);
    setVisibility("hidden");
    await run(20_000);
    fake.drop(1006); // its close is delivered just after the thaw's visibilitychange
    setVisibility("visible");
    await run(LIVE_TIMING.backoffMs[0] * 1.2 + 6000);
    expect(tickets).toBe(2); // one attempt, not cut at 5 s
    expect(closes()).toEqual(["server-close 1006"]);
    await run(3000);
    expect(fake.connections).toHaveLength(2);
    expect(client.view(DROP).connection).toBe("live");
  });

  it("a glance away (under the park) in a quiet stretch comes back live at once, not stale until the next pong (review L2)", async () => {
    const { fake, client } = setup({ latencyMs: () => 1200 }); // 3G: a pong takes 2.4 s
    room(fake);
    client.subscribe(DROP, () => {});
    await run(5000);
    expect(client.view(DROP).connection).toBe("live");
    setVisibility("hidden");
    await run(5000); // no app ping while hidden: no frame for 5 s
    setVisibility("visible");
    await run(100);
    expect(client.view(DROP).connection).toBe("live");
  });

  it("a glance away on a socket that died meanwhile: back, it reads stale within 3 s and is replaced within 5 s", async () => {
    const { fake, client } = setup();
    room(fake);
    client.subscribe(DROP, () => {});
    await run(1000);
    setVisibility("hidden");
    fake.silence();
    await run(5000);
    setVisibility("visible");
    await run(LIVE_TIMING.staleAfterMs + 100);
    expect(client.view(DROP).connection).not.toBe("live");
    await run(2000);
    expect(fake.connections[0]!.state).not.toBe("open");
  });

  it("a sub still waiting for its snapshot when the page hides isn't replaced while hidden: it is parked and asked again on return (review L3)", async () => {
    const { fake, client, count, closes } = setup();
    const story = liveStory({ dropId: DROP, startedAtMs: fake.serverNow() - 2_200_000 });
    fake.play({
      name: "a slow first snapshot",
      dropId: DROP,
      subReplies: [{ messages: [] }, { messages: [story.snapshot(3420, 2330)] }],
      steps: [],
    });
    client.subscribe(DROP, () => {});
    await run(500); // the sub is out, its answer never comes
    setVisibility("hidden");
    await run(LIVE_TIMING.snapshotWaitMs + 2000);
    expect(closes()).toEqual([]);
    expect(count("unsub")).toBe(1); // no fan-out meanwhile
    setVisibility("visible");
    await run(500);
    expect(count("sub")).toBe(2);
    expect(client.view(DROP).connection).toBe("live");
    expect(fake.connections).toHaveLength(1);
  });

  it("on return, a socket that missed its last pongs before the hide is replaced at once, and the next socket's slow ticket isn't cut (review L1, trigger B)", async () => {
    let tickets = 0;
    const { fake, client } = setup({
      fetch: async () => {
        tickets += 1;
        if (tickets > 1) await new Promise((resolve) => setTimeout(resolve, 7000));
        return Response.json({
          ticket: `t-${tickets}`,
          url: FAKE_LIVE_URL,
          expiresAt: new Date(Date.now() + 60_000).toISOString(),
        });
      },
    });
    room(fake);
    client.subscribe(DROP, () => {});
    await run(1000);
    fake.silence(); // the pings at 2 s and 4 s go unanswered...
    await run(3500);
    setVisibility("hidden"); // ...before the hide (and before the 6 s replace)
    await run(120_000);
    setVisibility("visible");
    await run(LIVE_TIMING.backoffMs[0] * 1.2 + 6000);
    expect(tickets).toBe(2);
    await run(3000);
    expect(client.view(DROP).connection).toBe("live");
  });

  it("a live room's dead socket is replaced within 5 s of the return too", async () => {
    const { fake, client } = setup();
    room(fake);
    client.subscribe(DROP, () => {});
    await run(1000);
    setVisibility("hidden");
    await run(40_000);
    fake.silence();
    setVisibility("visible");
    await run(LIVE_TIMING.returnCheckMs + 100);
    expect(fake.connections[0]!.state).not.toBe("open");
  });
});

describe("rule 3: the socket outlives the last screen by 60 s", () => {
  it("the last screen leaves: its unsub goes after 1 s, the socket stays; a follow within 60 s takes no ticket; then it closes as done", async () => {
    const { fake, client, count, closes } = setup();
    room(fake);
    room(fake, OTHER);
    const leave = client.subscribe(DROP, () => {});
    await run(1000);
    const before = tickets();
    leave();
    await run(LIVE_TIMING.lingerMs + 100);
    expect(count("unsub")).toBe(1);
    expect(fake.connections[0]!.state).toBe("open");
    await run(30_000); // room → result → Home
    const leaveOther = client.subscribe(OTHER, () => {});
    await run(200);
    expect(client.view(OTHER).connection).toBe("live");
    expect(fake.connections).toHaveLength(1);
    expect(tickets() - before).toBe(0);
    leaveOther();
    await run(LIVE_TIMING.lingerMs + LIVE_TIMING.socketLingerMs - 500);
    expect(fake.connections[0]!.state).toBe("open");
    await run(1000);
    expect(fake.connections[0]!.state).not.toBe("open");
    expect(closes()).toEqual(["done 1000"]);
  });
});

describe("rule 4: a failure the server caused backs off with full jitter, 30 s at most", () => {
  /** How long after each close the next socket came, for `n` closes with `code` right after each one opened. */
  async function gapsAfter(fake: ReturnType<typeof createFakeLive>, code: number, n: number) {
    const gaps: number[] = [];
    for (let i = 0; i < n; i += 1) {
      const count = fake.connections.length;
      const closedAt = Date.now();
      fake.drop(code);
      // Within the 30 s cap and a margin, or the client stopped reconnecting.
      for (let waited = 0; fake.connections.length === count && waited < 32_000; waited += 10)
        await run(10);
      expect(fake.connections.length, `a socket after close ${i + 1}`).toBeGreaterThan(count);
      gaps.push(fake.connections.at(-1)!.at - closedAt);
      await run(10);
    }
    return gaps;
  }

  it("1013 (and 1012): each delay a random share of 1 → 2 → 4 → 8 → 16 → 30 s; a network drop keeps 0.5 → 8 s + 20 %", async () => {
    const server = setup({ random: () => 0.999 });
    room(server.fake);
    server.client.subscribe(DROP, () => {});
    await run(5000); // healthy: the next failure starts from the first step
    const gaps = await gapsAfter(server.fake, 1013, 7);
    const steps = [1000, 2000, 4000, 8000, 16_000, 30_000, 30_000];
    gaps.forEach((gap, i) => {
      expect(gap, `delay ${i + 1}`).toBeGreaterThanOrEqual(Math.floor(steps[i]! * 0.999));
      expect(gap, `delay ${i + 1}`).toBeLessThanOrEqual(steps[i]! + 30);
    });
    const half = setup({ random: () => 0.5 });
    room(half.fake);
    half.client.subscribe(DROP, () => {});
    await run(5000);
    const [restart] = await gapsAfter(half.fake, 1012, 1);
    expect(restart).toBeGreaterThanOrEqual(500);
    expect(restart).toBeLessThan(530);
    server.client.close();
    half.client.close();

    const network = setup({ random: () => 0.999 });
    room(network.fake);
    network.client.subscribe(DROP, () => {});
    await run(5000);
    const cuts = await gapsAfter(network.fake, 1006, 6);
    [500, 1000, 2000, 4000, 8000, 8000].forEach((step, i) => {
      expect(cuts[i], `cut ${i + 1}`).toBeGreaterThanOrEqual(step + Math.floor(step * 0.2 * 0.999));
      expect(cuts[i], `cut ${i + 1}`).toBeLessThanOrEqual(step * 1.2 + 30);
    });
  });

  it("a ticket's 503: Retry-After first, then a random share of the step; a snapshot that never came is the server's too", async () => {
    const at: number[] = [];
    const answers = [
      () =>
        Response.json(
          { type: "about:blank", title: "Busy", status: 503, code: "INTERNAL" },
          {
            status: 503,
            headers: { "Content-Type": "application/problem+json", "Retry-After": "5" },
          },
        ),
      () =>
        Response.json(
          { type: "about:blank", title: "Busy", status: 503, code: "INTERNAL" },
          { status: 503, headers: { "Content-Type": "application/problem+json" } },
        ),
      () =>
        Response.json({
          ticket: `t-${at.length}`,
          url: FAKE_LIVE_URL,
          expiresAt: new Date(Date.now() + 60_000).toISOString(),
        }),
    ];
    const { fake, client } = setup({
      random: () => 0.5,
      fetch: async () => {
        at.push(Date.now());
        return answers[Math.min(at.length - 1, answers.length - 1)]!();
      },
    });
    // The first socket's sub is never answered (no snapshot), the next one's is.
    const story = liveStory({ dropId: DROP, startedAtMs: fake.serverNow() - 2_200_000 });
    fake.play({
      name: "no snapshot, then the room",
      dropId: DROP,
      subReplies: [{ messages: [] }, { messages: [story.snapshot(3410, 2200)] }],
      steps: [],
    });
    client.subscribe(DROP, () => {});
    await run(20_000);
    // 5 s (Retry-After) + 0.5 × 1 s; then 0.5 × 2 s; then the ticket.
    expect([at[1]! - at[0]!, at[2]! - at[1]!]).toEqual([5500, 1000]);
    expect(fake.connections.length).toBeGreaterThanOrEqual(2);
    // The snapshot wait (5 s) replaced the first socket; the next came after 0.5 × 4 s (its step after two failures).
    const [first, second] = fake.connections;
    expect(second!.at - first!.closedAt!).toBeGreaterThanOrEqual(1990);
    expect(second!.at - first!.closedAt!).toBeLessThan(2050);
    expect(client.view(DROP).connection).toBe("live");
  });
});

describe("AC3: no more sockets than today, and well under the 1008 limit", () => {
  const DROPS = Array.from(
    { length: 10 },
    (_, i) => `d0000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`,
  );

  it("10 room drops hidden past the park and back, twice: no 10 s window over 25 messages; ten quick glances away send no unsub", async () => {
    const { fake, client, sent, count } = setup();
    for (const id of DROPS) room(fake, id);
    for (const id of DROPS) client.subscribe(id, () => {});
    await run(1000);
    for (let i = 0; i < 2; i += 1) {
      setVisibility("hidden");
      await run(LIVE_TIMING.parkAfterMs + 500);
      setVisibility("visible");
      await run(100);
    }
    await run(3000);
    for (let i = 0; i < 10; i += 1) {
      setVisibility("hidden");
      await run(900);
      setVisibility("visible");
      await run(100);
    }
    expect(count("unsub")).toBe(20);
    const most = Math.max(
      ...sent.map(
        ({ at }) => sent.filter((frame) => frame.at >= at && frame.at < at + 10_000).length,
      ),
    );
    // At most one batch of unsubs and one of subs (10 each) and a ping per 2 s: 25 of the 30 allowed.
    expect(most).toBeLessThanOrEqual(25);
    expect(fake.connections).toHaveLength(1);
  });

  it("a 4409 on a socket already replaced leaves the client connected; nothing from it applies (backlog: F49, F12i)", async () => {
    const { fake, client, sockets } = setup();
    const story = room(fake);
    client.subscribe(DROP, () => {});
    await run(1000);
    fake.silence();
    await run(LIVE_TIMING.replaceAfterMs + 1500); // replaced: a second socket, synced
    expect(fake.connections).toHaveLength(2);
    expect(client.view(DROP).snapshot?.seq).toBe(3420);
    // The first socket's own handlers, fired late as a slow network would (the client's are arrow functions).
    const fire = (handler: unknown, event: object) => (handler as (event: object) => void)(event);
    const old = sockets[0]!;
    fire(old.onmessage, { data: JSON.stringify(story.bid(3421, 2331)) });
    fire(old.onclose, { code: 4409, reason: "replaced", wasClean: true });
    await run(100);
    expect(client.view(DROP).snapshot?.seq).toBe(3420);
    expect(client.view(DROP).stopped).toBeNull();
    expect(client.view(DROP).connection).toBe("live");
    expect(fake.connections[1]!.state).toBe("open");
  });
});

describe("F76: the tab's lag apart from the path's (B30a)", () => {
  it("a slow pong's round trip is timed on the monotonic clock: a phone clock moved meanwhile doesn't count", async () => {
    const { fake, client, entries } = setup({ latencyMs: () => 600 });
    room(fake);
    client.subscribe(DROP, () => {});
    await run(700); // open, and its first ping on its way
    vi.setSystemTime(Date.now() + 10_000);
    await run(1500);
    expect(entries.find((entry) => entry.kind === "pong")).toMatchObject({ rttMs: 1200 });
  });

  it("each drop's entry to and exit from stale (3 s without a frame) is logged (the log's chunk adds how long)", async () => {
    const { fake, client, entries } = setup();
    room(fake);
    client.subscribe(DROP, () => {});
    await run(1000);
    fake.silence();
    await run(15_000); // stale, then replaced: the next socket's snapshot
    const told = entries.filter((entry) => entry.kind === "stale" || entry.kind === "stale-end");
    expect(told).toMatchObject([
      { kind: "stale", dropId: DROP },
      { kind: "stale-end", dropId: DROP },
    ]);
    expect(told[1]!.at - told[0]!.at).toBeGreaterThanOrEqual(3000);
    expect(told[1]!.at - told[0]!.at).toBeLessThan(5000);
  });

  it("a return with its room parked logs the stale stretch until the fresh snapshot; nothing stale is logged while hidden", async () => {
    const { fake, client, entries } = setup();
    room(fake);
    client.subscribe(DROP, () => {});
    await run(1000);
    setVisibility("hidden");
    await run(20_000);
    setVisibility("visible");
    await run(500);
    const after = entries.slice(entries.findIndex((entry) => entry.kind === "hidden"));
    expect(after.map((entry) => entry.kind).filter((kind) => kind !== "pong")).toEqual([
      "hidden",
      "visible",
      "stale",
      "stale-end",
    ]);
    const stale = after.find((entry) => entry.kind === "stale")!;
    expect(after.find((entry) => entry.kind === "stale-end")!.at - stale.at).toBeLessThan(500);
  });
});
