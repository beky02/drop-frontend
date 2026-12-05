// The live client against the in-memory fake server (fake timers, no sleeps): AC 1 (gap → one resubscribe), AC 2
// (offset within ±50 ms at 200 ± 80 ms RTT), AC 3 (disconnect → stale within 3 s, live again on a fresh snapshot),
// plus backoff, single-use tickets, offline, validation and timers. Tickets come from the shared MSW mock.
import { MOCK_BASE_URL, createApiClient } from "@drop/api";
import { setupMockServer } from "@drop/api/mocks/node";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { LIVE_TIMING, createLiveClient, type DropFacts, type LiveClient } from "./client";
import {
  FAKE_LIVE_URL,
  createFakeLive,
  disconnectScript,
  duplicateScript,
  gapScript,
  liveStory,
  silentScript,
  type FakeLiveOptions,
  type LiveScript,
} from "./testing";
import type { LiveSocket, LiveSocketConstructor } from "./socket";
import { createSchemaValidator } from "./validate";
import type { LiveDrop } from "./view";

const DROP = "d0000000-0000-4000-8000-0000000a1700";
const OTHER = "d0000000-0000-4000-8000-000000055000";
const CLIENT_NOW = Date.UTC(2026, 10, 21, 17, 36, 40);

const mock = setupMockServer({ liveUrl: FAKE_LIVE_URL });
beforeAll(() => mock.listen());
afterAll(() => mock.close());
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(CLIENT_NOW);
});
let clients: LiveClient[] = [];
afterEach(() => {
  for (const client of clients) client.close();
  clients = [];
  vi.useRealTimers();
  mock.reset();
});

/** A deterministic [0, 1) source (mulberry32). */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function setup(fakeOptions: FakeLiveOptions = {}, random = () => 0, validate = true) {
  const fake = createFakeLive({
    validateClient: createSchemaValidator("ClientMessage"),
    ...fakeOptions,
  });
  const snapshots: number[] = [];
  const client = createLiveClient({
    // 0.13.0 (B21): a ticket needs a session.
    api: createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => "mock-access-1" }),
    WebSocket: fake.WebSocket,
    // Off: what a production build runs (lib/live.tsx validates only with dev tools), for messages the contract dropped.
    validate: validate ? createSchemaValidator() : undefined,
    random,
    onSnapshot: (_dropId, snapshot) => snapshots.push(snapshot.seq),
  });
  clients.push(client);
  // 2,200 s into the drop on the server's clock (phase 3), so the story's times are the server's.
  const story = liveStory({ dropId: DROP, startedAtMs: fake.serverNow() - 2_200_000 });
  return { fake, client, story, snapshots };
}

/** A `postponed` as the funding gate sent it before 0.13.34 (no new start): no longer the contract's. */
function gatePostpone(message: object) {
  const old = { ...message } as Record<string, unknown>;
  delete old.startAt;
  delete old.postponedFromStartAt;
  return old as never;
}

/** Follow a drop; every view the client publishes is kept with the client time it came at. */
function follow(client: LiveClient, dropId = DROP) {
  const views: { at: number; view: LiveDrop }[] = [];
  const stop = client.subscribe(dropId, () =>
    views.push({ at: Date.now(), view: client.view(dropId) }),
  );
  return {
    stop,
    views,
    get view() {
      return client.view(dropId);
    },
  };
}

const run = (ms: number) => vi.advanceTimersByTimeAsync(ms);
/** Advance until the client time is `at`. */
const runTo = (at: number) => run(at - Date.now());

/** When the view first showed bid `seq` (it arrived then). */
function arrival(views: { at: number; view: LiveDrop }[], seq: number) {
  const found = views.find(({ view }) => view.snapshot?.seq === seq);
  if (!found) throw new Error(`bid ${seq} never arrived`);
  return found.at;
}

describe("AC 1 — seq order, duplicates and gaps", () => {
  it("a seq gap sends one sub and ends on the fresh snapshot plus the bids after it", async () => {
    const { fake, client, story, snapshots } = setup();
    fake.play(gapScript(story));
    const drop = follow(client);
    await run(3000);

    expect(fake.subs(DROP)).toBe(2); // the first and exactly one resubscribe
    expect(snapshots).toEqual([3410, 3416]);
    const { snapshot, you, connection } = drop.view;
    expect(connection).toBe("live");
    expect(snapshot).toMatchObject({
      seq: 3417,
      bidCount: 3417,
      leaderHandle: "Meron_19",
      deadlineAt: story.at(2217 + 60),
    });
    expect(snapshot?.recentBids.map((row) => row.seq)).toEqual([
      3417, 3416, 3415, 3414, 3413, 3412,
    ]);
    expect(you).toMatchObject({ seq: 3417, isLeader: false, bidsUsed: 5 });

    // Along the way: 3412 applied once, the gap cleared the user's `you` until the resync's, and nothing after
    // 3412 showed before the fresh snapshot.
    const seqs = drop.views.map(({ view }) => view.snapshot?.seq ?? null);
    expect(seqs.filter((seq) => seq !== null && seq > 3412 && seq < 3416)).toEqual([]);
    const youAt = drop.views.findIndex(({ view }) => view.you?.seq === 3412);
    const clearedAt = drop.views.findIndex(({ view }, i) => i > youAt && view.you === null);
    const resyncAt = drop.views.findIndex(({ view }) => view.snapshot?.seq === 3416);
    expect(youAt).toBeGreaterThan(-1);
    expect(clearedAt).toBeGreaterThan(youAt);
    expect(clearedAt).toBeLessThan(resyncAt);
    expect(drop.views[clearedAt]!.view.snapshot?.seq).toBe(3412);
    expect(drop.views[resyncAt]!.view.you).toBeNull(); // the snapshot carries none (005)
    expect(drop.views[resyncAt + 1]!.view.you).toMatchObject({ seq: 3416, isLeader: true });
  });

  it("bids that arrive while resyncing are neither applied nor a second gap", async () => {
    const { fake, client, story } = setup();
    const script: LiveScript = {
      name: "slow resync",
      dropId: DROP,
      subReplies: [
        { messages: [story.snapshot(3410, 2200)] },
        { delayMs: 2000, messages: [story.snapshot(3425, 2240)] },
      ],
      steps: [
        { afterMs: 100, do: "send", messages: [story.bid(3412, 2202)] }, // a gap
        ...[3413, 3418, 3420, 3425].map((seq) => ({
          afterMs: 300,
          do: "send" as const,
          messages: [story.bid(seq, 2200 + seq - 3400)],
        })),
      ],
    };
    fake.play(script);
    const drop = follow(client);
    await run(1500);
    expect(drop.view.snapshot?.seq).toBe(3410);
    await run(1500);
    expect(fake.subs(DROP)).toBe(2);
    expect(drop.view.snapshot?.seq).toBe(3425);
  });

  it("drops duplicates and an older bid without resubscribing", async () => {
    const { fake, client, story } = setup();
    fake.play(duplicateScript(story));
    const drop = follow(client);
    await run(2000);
    expect(fake.subs(DROP)).toBe(1);
    expect(drop.view.snapshot?.seq).toBe(3412);
    expect(drop.view.snapshot?.recentBids.map((row) => row.seq)).toEqual([
      3412, 3411, 3410, 3409, 3408, 3407, 3406,
    ]);
    // A view per change only: snapshot, 3411, 3412 (plus the connection going live).
    const distinct = new Set(drop.views.map(({ view }) => view.snapshot));
    expect([...distinct].map((s) => s?.seq ?? null)).toEqual([null, 3410, 3411, 3412]);
  });

  it("two drops share one socket, each with its own sub and state", async () => {
    const { fake, client, story } = setup();
    const tv = liveStory({ dropId: OTHER, startedAtMs: story.startedAtMs });
    fake.play({
      name: "a",
      dropId: DROP,
      subReplies: [{ messages: [story.snapshot(3410, 2200)] }],
      steps: [],
    });
    fake.play({
      name: "b",
      dropId: OTHER,
      subReplies: [{ messages: [tv.snapshot(7, 900)] }],
      steps: [],
    });
    const a = follow(client, DROP);
    const b = follow(client, OTHER);
    await run(100);
    fake.push(story.bid(3411, 2201), tv.bid(8, 901));
    await run(100);
    expect(fake.connections).toHaveLength(1);
    expect([fake.subs(DROP), fake.subs(OTHER)]).toEqual([1, 1]);
    expect([a.view.snapshot?.seq, b.view.snapshot?.seq]).toEqual([3411, 8]);
  });
});

describe("AC 2 — time sync", () => {
  // 200 ± 80 ms RTT: each way 100 ± 40 ms, drawn per frame (order kept, like TCP).
  it.each([
    ["the phone 90 s ahead", -90_000],
    ["the phone 2 h 13 min 7 s behind", 2 * 3_600_000 + 13 * 60_000 + 7_000],
    ["37 ms apart", 37],
  ])(
    "the offset estimate stays within ±50 ms at 200 ± 80 ms RTT (%s)",
    async (_name, trueOffset) => {
      const rng = seeded(trueOffset);
      const { fake, client, story } = setup({
        serverOffsetMs: trueOffset,
        latencyMs: () => 60 + Math.floor(rng() * 81),
      });
      fake.play({
        name: "quiet",
        dropId: DROP,
        subReplies: [{ messages: [story.snapshot(3410, 2200)] }],
        steps: [],
      });
      const drop = follow(client);
      const estimates: number[] = [];
      for (let t = 0; t < 60_000; t += 100) {
        await run(100);
        const offset = drop.view.serverOffsetMs;
        if (offset !== null) estimates.push(offset);
      }
      const pings = fake.received.filter((m) => m.type === "ping").length;
      expect(pings).toBeGreaterThanOrEqual(30); // one on open, then every 2 s
      expect(estimates.length).toBeGreaterThan(500);
      for (const estimate of estimates) {
        expect(Number.isInteger(estimate)).toBe(true);
        expect(Math.abs(estimate - trueOffset)).toBeLessThanOrEqual(50);
      }
      // The countdown uses it: 0:52 left at the snapshot, on the server's clock.
      const left = drop.view.remainingMs(Date.now());
      const truth = Date.parse(story.at(2252)) - fake.serverNow();
      expect(Math.abs(left! - Math.max(0, truth))).toBeLessThanOrEqual(50);
    },
  );

  it("moves to the next phase at the server's nextPhaseAt, on the server's clock", async () => {
    const { fake, client, story } = setup({ serverOffsetMs: -90_000 });
    fake.play({
      name: "phase",
      dropId: DROP,
      subReplies: [{ messages: [story.snapshot(3500, 2690)] }],
      steps: [],
    });
    const drop = follow(client);
    await run(50);
    expect(drop.view.phase).toMatchObject({ index: 2, nextAt: story.at(2700) });
    // The server reaches 2,700 s when the phone reads that time + 90 s.
    const flipAt = Date.parse(story.at(2700)) + 90_000;
    await runTo(flipAt - 1);
    expect(drop.view.phase?.index).toBe(2);
    await runTo(flipAt);
    // FINAL, then the fifth phase, LAST from 3,600 s (F25b: the contract's five defaults).
    expect(drop.view.phase).toEqual({ index: 3, count: 5, resetS: 30, nextAt: story.at(3600) });
  });
});

describe("AC 3 — stale and reconnect", () => {
  it("a dropped socket goes stale within 3 s and live again on a fresh snapshot", async () => {
    const { fake, client, story, snapshots } = setup();
    fake.play(disconnectScript(story));
    const drop = follow(client);
    await run(1000);
    const last = arrival(drop.views, 3411); // the last message before the drop
    expect(fake.connections[0]!.state).toBe("closed");

    // The spec's 3 s, not LIVE_TIMING's: the test must fail if the constant drifts.
    await runTo(last + 2999);
    expect(drop.view.connection).toBe("live");
    await runTo(last + 3000);
    expect(drop.view.connection).toBe("stale");
    expect(drop.view.snapshot?.seq).toBe(3411); // still shown, greyed by the room (C10)

    await run(10_000);
    expect(drop.view.connection).toBe("live");
    expect(drop.view.snapshot?.seq).toBe(3420);
    expect(snapshots).toEqual([3410, 3420]);
    expect(fake.connections.map((c) => c.state)).toEqual([
      "closed",
      "refused",
      "refused",
      "refused",
      "open",
    ]);
  });

  // 0.13.0 (request 005's answer): two pings in a row without a pong = dead. The silent socket (quiet from 0.5 s,
  // pongs too) leaves its pings at 2 s and 4 s unanswered: at 6 s, where a third would go, it is replaced, before the
  // quiet-socket backstop (6 s after its last frame, about 6.5 s).
  it("a silent socket goes stale at 3 s and is replaced once two pings in a row go unanswered", async () => {
    const { fake, client, story } = setup();
    fake.play(silentScript(story));
    const drop = follow(client);
    await run(1000);
    const last = arrival(drop.views, 3411);

    await runTo(last + 2999);
    expect(drop.view.connection).toBe("live");
    await runTo(last + 3000);
    expect(drop.view.connection).toBe("stale");
    expect(fake.connections).toHaveLength(1);
    expect(fake.connections[0]!.closedAt).toBeNull();
    // Not at the first miss: the ping at 4 s finds one unanswered and still goes (review Q4).
    await runTo(last + 5800);
    expect(fake.connections[0]!.closedAt).toBeNull();

    await runTo(last + 5999);
    expect(fake.connections[0]!.state).toBe("closed");
    // (The silent fake records nothing after 0.5 s; the backstop would only fire 6 s after its last frame.)
    await run(LIVE_TIMING.backoffMs[0] + 100);
    expect(fake.connections).toHaveLength(2);
    expect(drop.view.connection).toBe("live");
    expect(drop.view.snapshot?.seq).toBe(3420);
  });

  it("a blip that reconnects at once never shows stale", async () => {
    const { fake, client, story } = setup();
    fake.play({
      name: "blip",
      dropId: DROP,
      subReplies: [
        { messages: [story.snapshot(3410, 2200)] },
        { messages: [story.snapshot(3413, 2210)] },
      ],
      steps: [
        { afterMs: 100, do: "send", messages: [story.bid(3411, 2201)] },
        { afterMs: 400, do: "drop" },
      ],
    });
    const drop = follow(client);
    await run(10_000);
    expect(drop.view.snapshot?.seq).toBe(3413);
    expect(drop.views.map(({ view }) => view.connection)).not.toContain("stale");
    expect(drop.view.connection).toBe("live");
  });

  it("reconnects after 0.5, 1, 2, 4, 8, 8 s, and starts again at 0.5 s once a snapshot came", async () => {
    const { fake, client, story } = setup();
    fake.play({
      name: "down",
      dropId: DROP,
      subReplies: [{ messages: [story.snapshot(3410, 2200)] }],
      steps: [],
    });
    fake.refuse(23_500);
    follow(client);
    await run(30_000);
    // From each close the client saw to its next connection: the backoff alone.
    const waits = (from = 0) =>
      fake.connections.slice(from + 1).map((c, i) => c.at - fake.connections[from + i]!.closedAt!);
    expect(waits()).toEqual([500, 1000, 2000, 4000, 8000, 8000]);
    expect(fake.connections.at(-1)!.state).toBe("open");

    fake.drop();
    await run(LIVE_TIMING.backoffMs[0] + 50);
    expect(fake.connections).toHaveLength(8);
    expect(waits(6)).toEqual([500]);
  });

  it("adds up to 20 % jitter to each delay", async () => {
    const { fake, client, story } = setup({}, () => 0.999);
    fake.play({
      name: "down",
      dropId: DROP,
      subReplies: [{ messages: [story.snapshot(3410, 2200)] }],
      steps: [],
    });
    fake.refuse(10_000);
    follow(client);
    await run(5000);
    const [first, second, third] = fake.connections;
    expect([second!.at - first!.closedAt!, third!.at - second!.closedAt!]).toEqual([599, 1199]);
  });

  it("every attempt gets a new single-use ticket from POST /live/ticket", async () => {
    const { fake, client, story } = setup();
    fake.play(disconnectScript(story));
    follow(client);
    await run(12_000);
    const tickets = fake.connections.map((c) => c.ticket);
    expect(tickets).toHaveLength(5);
    expect(new Set(tickets).size).toBe(5);
    expect(tickets.every((t) => /^mock-ticket-\d+$/.test(t ?? ""))).toBe(true);
    expect(mock.log.filter((entry) => entry.op === "POST /live/ticket")).toHaveLength(5);
    expect(fake.connections[0]!.url).toBe(`${FAKE_LIVE_URL}?ticket=${tickets[0]}`);
  });

  it("no snapshot yet and no network → offline, then live once the network answers", async () => {
    mock.use("liveTicket:NETWORK", { once: true });
    const { fake, client, story } = setup();
    fake.play({
      name: "late",
      dropId: DROP,
      subReplies: [{ messages: [story.snapshot(3410, 2200)] }],
      steps: [],
    });
    const drop = follow(client);
    expect(drop.view.connection).toBe("connecting");
    await run(10);
    expect(drop.view.connection).toBe("offline");
    expect(fake.connections).toHaveLength(0);
    await run(LIVE_TIMING.backoffMs[0]);
    expect(drop.view.connection).toBe("live");
  });

  it("a ticket url that isn't wss: never opens; ws: only on this machine, and only when allowed (SEC1)", async () => {
    const fake = createFakeLive();
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const ticketing = (url: string, allowLoopbackWs = false) =>
      createLiveClient({
        api: createApiClient({
          baseUrl: MOCK_BASE_URL,
          getToken: () => "mock-access-1",
          fetch: async () =>
            Response.json({
              ticket: "t-1",
              url,
              expiresAt: new Date(Date.now() + 60_000).toISOString(),
            }),
        }),
        WebSocket: fake.WebSocket,
        allowLoopbackWs,
      });
    const plain = ticketing("ws://live.example.et/v1/live", true);
    const https = ticketing("https://live.example.et/v1/live", true);
    const localByDefault = ticketing("ws://127.0.0.1:4100/v1/live");
    const lookalike = ticketing("ws://localhost.example.et/v1/live", true);
    const local = ticketing("ws://127.0.0.1:4100/v1/live", true);
    const all = [plain, https, localByDefault, lookalike, local];
    clients.push(...all);
    for (const c of all) c.subscribe(DROP, () => {});
    await run(10);
    expect(fake.connections.map((c) => c.url)).toEqual(["ws://127.0.0.1:4100/v1/live?ticket=t-1"]);
    expect(errors).toHaveBeenCalledTimes(4);
    expect(errors.mock.calls.flat().join(" ")).not.toContain("t-1");
  });
});

describe("validation and lifecycle", () => {
  it("a message the contract rejects is dropped and logged; the drop stays live", async () => {
    const { fake, client, story } = setup();
    fake.play({
      name: "bad",
      dropId: DROP,
      subReplies: [{ messages: [story.snapshot(3410, 2200)] }],
      steps: [],
    });
    const drop = follow(client);
    await run(100);
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const bad = story.bid(3411, 2201);
    fake.push({ ...bad, bid: { ...bad.bid, extra: 1 } } as never);
    fake.pushRaw("{not json");
    await run(100);
    expect(drop.view.snapshot?.seq).toBe(3410);
    expect(errors).toHaveBeenCalledTimes(2);
    expect(String(errors.mock.calls[0]![0])).toMatch(
      /^\[live\] dropped a message the contract rejects — bid: /,
    );
    expect(drop.view.connection).toBe("live");
    fake.push(bad);
    await run(100);
    expect(drop.view.snapshot?.seq).toBe(3411);
  });

  it("two followers share one sub; unsub 1 s after the last leaves, the socket kept 60 s for the next screen (F76), then closed with no timer left", async () => {
    const { fake, client, story } = setup();
    fake.play({
      name: "a",
      dropId: DROP,
      subReplies: [{ messages: [story.snapshot(3410, 2200)] }],
      steps: [],
    });
    const a = follow(client);
    const b = follow(client);
    await run(100);
    expect(fake.subs(DROP)).toBe(1);
    expect(a.view).toBe(b.view);
    a.stop();
    b.stop();
    await run(LIVE_TIMING.lingerMs - 1);
    expect(fake.received.some((m) => m.type === "unsub")).toBe(false);
    const again = follow(client); // a remount inside the grace keeps the channel
    await run(LIVE_TIMING.lingerMs);
    expect(fake.subs(DROP)).toBe(1);
    again.stop();
    await run(LIVE_TIMING.lingerMs);
    await run(10);
    expect(fake.received.at(-1)).toEqual({ type: "unsub", dropId: DROP });
    expect(fake.connections[0]!.state).toBe("open");
    await run(LIVE_TIMING.socketLingerMs);
    expect(fake.connections[0]!.state).toBe("closed");
    // fetch (undici) keeps a 1 s timer of its own after the ticket request; the client's would outlast it (the
    // stale timer was due 3 s after the last pong, the socket's replace timer 6 s).
    await run(1500);
    expect(vi.getTimerCount()).toBe(0);
    expect(client.view(DROP).connection).toBe("connecting");
  });
});

/**
 * A ticket endpoint that answers after `delays[n]` ms for the n-th request (`Infinity`: never). Like `fetch`, it
 * honours aborts, and a request aborted before it arrived is never sent (not in `sent`, not counted).
 */
function slowTickets(delays: number[]) {
  const sent: Request[] = [];
  const fetch = (request: Request) =>
    new Promise<Response>((resolve, reject) => {
      const abort = () => reject(new DOMException("The operation was aborted.", "AbortError"));
      if (request.signal.aborted) return abort();
      const delay = delays[Math.min(sent.length, delays.length - 1)]!;
      sent.push(request);
      const ticket = `slow-ticket-${sent.length}`;
      const answer = () =>
        resolve(
          Response.json({
            ticket,
            url: FAKE_LIVE_URL,
            expiresAt: new Date(Date.now() + 60_000).toISOString(),
          }),
        );
      const timer = Number.isFinite(delay) ? setTimeout(answer, delay) : undefined;
      request.signal.addEventListener("abort", () => {
        clearTimeout(timer);
        abort();
      });
    });
  return { fetch, sent, count: () => sent.length };
}

function setupSlow(
  delays: number[],
  getToken: () => string | null | Promise<string | null> = () => null,
  waitForSession?: () => Promise<unknown> | null,
  onSessionWork?: (began: () => void) => () => void,
) {
  const fake = createFakeLive({ validateClient: createSchemaValidator("ClientMessage") });
  const tickets = slowTickets(delays);
  const onTicketError = vi.fn();
  const client = createLiveClient({
    api: createApiClient({ baseUrl: MOCK_BASE_URL, getToken, fetch: tickets.fetch }),
    WebSocket: fake.WebSocket,
    validate: createSchemaValidator(),
    random: () => 0,
    onTicketError,
    waitForSession,
    onSessionWork,
  });
  clients.push(client);
  const story = liveStory({ dropId: DROP, startedAtMs: fake.serverNow() - 2_200_000 });
  return { fake, client, story, tickets, onTicketError };
}

describe("review round 1", () => {
  it("L1: while a gap resyncs, the newest bid's clock, leader and count still show (its row waits)", async () => {
    const { fake, client, story } = setup();
    fake.play({
      name: "slow resync near the end",
      dropId: DROP,
      subReplies: [
        { messages: [story.snapshot(3410, 2200, { deadlineAt: story.at(2202) })] }, // 0:02 left
        { delayMs: 4500, messages: [story.snapshot(3413, 2205)] },
      ],
      steps: [
        { afterMs: 100, do: "send", messages: [story.bid(3412, 2200.1)] }, // a gap: 3411 missing
        { afterMs: 1000, do: "send", messages: [story.bid(3413, 2201.1)] },
        { afterMs: 0, do: "send", messages: [story.bid(3411, 2200)] }, // older than what we know: no effect
      ],
    });
    const drop = follow(client);
    await run(3500);
    expect(fake.subs(DROP)).toBe(2);
    expect(drop.view.connection).toBe("live");
    // 3413 reset the clock to 60 s at 2,201.1 s: never the stale 0:00 of the pre-gap deadline.
    expect(drop.view.remainingMs(Date.now())).toBe(Date.parse(story.at(2261.1)) - fake.serverNow());
    expect(drop.view.snapshot).toMatchObject({
      seq: 3410, // the rows wait for the snapshot
      leaderHandle: "Meron_19",
      bidCount: 3413,
      deadlineAt: story.at(2261.1),
    });
    expect(drop.view.snapshot?.recentBids[0]?.seq).toBe(3410);
    await run(2000);
    expect(drop.view.snapshot?.seq).toBe(3413);
  });

  it("L4: someone else's newer bid means the user no longer leads, whatever the last you said", async () => {
    const { fake, client, story } = setup();
    fake.play(gapScript(story));
    const drop = follow(client);
    await run(3000);
    const contradictions = drop.views.filter(
      ({ view }) =>
        view.you?.isLeader && view.snapshot !== null && view.snapshot.seq > view.you.seq,
    );
    expect(contradictions).toEqual([]);
    // Bid 3417 (Meron_19) landed before the user's `you` for it: the 3416 `you` reads not leading at once.
    const at3417 = drop.views.find(({ view }) => view.snapshot?.seq === 3417)!.view;
    expect(at3417.you).toMatchObject({ seq: 3416, isLeader: false, bidsUsed: 5 });
  });

  it("Q1/L2: leaving and coming back while a ticket request is in flight still connects", async () => {
    const { fake, client, story } = setupSlow([3000]);
    fake.play({
      name: "a",
      dropId: DROP,
      subReplies: [{ messages: [story.snapshot(3410, 2200)] }],
      steps: [],
    });
    const first = follow(client);
    first.stop();
    await run(1500); // the 1 s grace ends: the channel is released mid-request
    const again = follow(client);
    await run(10_000);
    expect(fake.connections.length).toBeGreaterThan(0);
    expect(again.view.connection).toBe("live");
  });

  it("Q2/L3: a ticket request that never answers is abandoned after 10 s and retried", async () => {
    const { fake, client, story, tickets } = setupSlow([Infinity, 0]);
    fake.play({
      name: "a",
      dropId: DROP,
      subReplies: [{ messages: [story.snapshot(3410, 2200)] }],
      steps: [],
    });
    const drop = follow(client);
    await run(9_999);
    expect(tickets.count()).toBe(1);
    expect(drop.view.connection).toBe("connecting");
    await run(1);
    expect(drop.view.connection).toBe("offline"); // no data and no answer: G3
    await run(LIVE_TIMING.backoffMs[0] + 50);
    expect(tickets.count()).toBe(2);
    expect(drop.view.connection).toBe("live");
  });

  it("Q2/L3: a handshake that never opens is abandoned after 6 s and retried", async () => {
    const { fake, client, story } = setup();
    fake.play({
      name: "a",
      dropId: DROP,
      subReplies: [{ messages: [story.snapshot(3410, 2200)] }],
      steps: [],
    });
    fake.hang(5000);
    const drop = follow(client);
    await run(5_999);
    expect(fake.connections.map((c) => c.state)).toEqual(["connecting"]);
    await run(1);
    await run(5);
    expect(fake.connections[0]!.state).toBe("closed");
    await run(LIVE_TIMING.backoffMs[0] + 50);
    expect(fake.connections).toHaveLength(2);
    expect(drop.view.connection).toBe("live");
  });
});

describe("review round 1 — minors", () => {
  it("S1: a reconnect clears the user's you until the next one arrives", async () => {
    const { fake, client, story } = setup();
    fake.play({
      name: "you across a reconnect",
      dropId: DROP,
      subReplies: [
        { messages: [story.snapshot(3410, 2200)] },
        { messages: [story.snapshot(3420, 2230)] },
      ],
      steps: [
        { afterMs: 100, do: "send", messages: [story.you(3410, 2201, { balanceSantim: 8500 })] },
        { afterMs: 400, do: "drop" },
      ],
    });
    const drop = follow(client);
    await run(300);
    expect(drop.view.you?.balanceSantim).toBe(8500);
    await run(2000);
    expect(drop.view.snapshot?.seq).toBe(3420);
    expect(drop.view.you).toBeNull();
    fake.push(story.you(3420, 2231, { balanceSantim: 18_500 }));
    await run(10);
    expect(drop.view.you?.balanceSantim).toBe(18_500);
  });

  it("S2: every message of every script is valid against the contract", () => {
    const validate = createSchemaValidator();
    const story = liveStory({ dropId: DROP, startedAtMs: CLIENT_NOW - 2_200_000 });
    for (const script of [gapScript, duplicateScript, disconnectScript, silentScript].map((f) =>
      f(story),
    )) {
      const messages = [
        ...script.subReplies.flatMap((reply) => reply.messages),
        ...script.steps.flatMap((step) => (step.do === "send" ? step.messages : [])),
      ];
      expect(messages.length).toBeGreaterThan(0);
      for (const message of messages)
        expect(validate(message), `${script.name}: ${message.type}`).toBeNull();
    }
  });

  it("Q6: a sub unanswered for 5 s replaces the socket", async () => {
    const { fake, client, story } = setup();
    fake.play({
      name: "lost sub",
      dropId: DROP,
      subReplies: [
        { delayMs: 60_000, messages: [story.snapshot(3410, 2200)] },
        { messages: [story.snapshot(3411, 2206)] },
      ],
      steps: [],
    });
    const drop = follow(client);
    await run(4999);
    expect(fake.connections).toHaveLength(1);
    await run(1);
    await run(LIVE_TIMING.backoffMs[0] + 50);
    expect(fake.connections).toHaveLength(2);
    expect(drop.view.snapshot?.seq).toBe(3411);
  });

  it("Q6: a ticket refused with 503 is retried and reads connecting, not offline", async () => {
    const fake = createFakeLive();
    let calls = 0;
    const client = createLiveClient({
      api: createApiClient({
        baseUrl: MOCK_BASE_URL,
        getToken: () => "mock-access-1",
        fetch: async () =>
          ++calls === 1
            ? Response.json(
                { type: "about:blank", title: "Busy", status: 503, code: "INTERNAL" },
                { status: 503, headers: { "Content-Type": "application/problem+json" } },
              )
            : Response.json({
                ticket: "t-2",
                url: FAKE_LIVE_URL,
                expiresAt: new Date(Date.now() + 60_000).toISOString(),
              }),
      }),
      WebSocket: fake.WebSocket,
      random: () => 0.5, // F76: a 503 is the server's, retried after a random share of 1 s
    });
    clients.push(client);
    const story = liveStory({ dropId: DROP, startedAtMs: fake.serverNow() - 2_200_000 });
    fake.play({
      name: "a",
      dropId: DROP,
      subReplies: [{ messages: [story.snapshot(3410, 2200)] }],
      steps: [],
    });
    const drop = follow(client);
    await run(10);
    expect(calls).toBe(1);
    expect(drop.view.connection).toBe("connecting");
    await run(LIVE_TIMING.serverBackoffMs[0] / 2);
    expect(calls).toBe(2);
    expect(drop.view.connection).toBe("live");
  });

  it("L7: one slow, lopsided pong among quick ones doesn't move the estimate", async () => {
    const trueOffset = -4321;
    // Every way 60 ms, except pings sent between 8 and 9 s: 220 ms up (that pong alone would be 80 ms off).
    const { fake, client, story } = setup({
      serverOffsetMs: trueOffset,
      latencyMs: (direction) => {
        const t = Date.now() - CLIENT_NOW;
        return direction === "up" && t >= 8000 && t < 9000 ? 220 : 60;
      },
    });
    fake.play({
      name: "a",
      dropId: DROP,
      subReplies: [{ messages: [story.snapshot(3410, 2200)] }],
      steps: [],
    });
    const drop = follow(client);
    const seen: (number | null)[] = [];
    for (let t = 0; t < 12_000; t += 50) {
      await run(50);
      seen.push(drop.view.serverOffsetMs);
    }
    expect(new Set(seen.filter((o) => o !== null))).toEqual(new Set([trueOffset]));
  });

  it("L8: a socket that dies right after its snapshot doesn't reset the backoff", async () => {
    const { fake, client, story } = setup();
    fake.play({
      name: "flaky gateway",
      dropId: DROP,
      subReplies: [{ messages: [story.snapshot(3410, 2200)] }],
      steps: [],
    });
    const drop = follow(client);
    await run(50);
    for (const base of [500, 1000, 2000]) {
      expect(drop.view.snapshot).not.toBeNull();
      fake.drop();
      await run(base + 100);
    }
    const waits = fake.connections.slice(1).map((c, i) => c.at - fake.connections[i]!.closedAt!);
    expect(waits).toEqual([500, 1000, 2000]);
  });

  it("Q3: a late unsubscribe after close() is harmless, and the closed client doesn't come back (F05c)", async () => {
    const { fake, client, story } = setup();
    fake.play({
      name: "a",
      dropId: DROP,
      subReplies: [{ messages: [story.snapshot(3410, 2200)] }],
      steps: [],
    });
    const old = follow(client);
    await run(50);
    client.close();
    old.stop();
    old.stop(); // twice: idempotent
    follow(client); // following again takes a new client (F05c)
    await run(LIVE_TIMING.lingerMs + 200);
    expect(fake.connections.map((connection) => connection.state)).toEqual(["closed"]);
    expect(fake.subs(DROP)).toBe(1); // never subscribed again
  });

  it("Q3: a late unsubscribe can't take down a drop followed again after its channel was released", async () => {
    const { fake, client, story } = setup();
    fake.play({
      name: "a",
      dropId: DROP,
      subReplies: [{ messages: [story.snapshot(3410, 2200)] }],
      steps: [],
    });
    const old = follow(client);
    await run(50);
    old.stop();
    await run(LIVE_TIMING.lingerMs + 10); // released: the socket closed
    const again = follow(client);
    old.stop(); // late, and twice: idempotent
    await run(LIVE_TIMING.lingerMs + 200);
    expect(again.view.connection).toBe("live");
    expect(fake.connections.at(-1)!.state).toBe("open");
    expect(fake.received.at(-1)?.type).not.toBe("unsub");
  });

  it("P6: a phase boundary weeks away doesn't spin the phase timer", async () => {
    const { fake, client, story } = setup();
    const farAway = new Date(fake.serverNow() + 30 * 24 * 3_600_000).toISOString();
    fake.play({
      name: "far",
      dropId: DROP,
      subReplies: [{ messages: [story.snapshot(3410, 2200, { nextPhaseAt: farAway })] }],
      steps: [],
    });
    follow(client);
    await run(50);
    const timers = vi.spyOn(globalThis, "setTimeout");
    await run(5000);
    // Pings, pongs, stale and replace timers re-armed per frame: a few dozen at most, not a busy loop.
    expect(timers.mock.calls.length).toBeLessThan(40);
  });

  it("SEC3: an onSnapshot that throws is logged by its name only", async () => {
    const fake = createFakeLive();
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const client = createLiveClient({
      // 0.13.0 (B21): a ticket needs a session.
      api: createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => "mock-access-1" }),
      WebSocket: fake.WebSocket,
      onSnapshot: () => {
        throw new TypeError("GET /wallet failed: Bearer secret-token");
      },
    });
    clients.push(client);
    const story = liveStory({ dropId: DROP, startedAtMs: fake.serverNow() - 2_200_000 });
    fake.play({
      name: "a",
      dropId: DROP,
      subReplies: [{ messages: [story.snapshot(3410, 2200)] }],
      steps: [],
    });
    const drop = follow(client);
    await run(50);
    expect(drop.view.snapshot?.seq).toBe(3410);
    expect(errors.mock.calls).toEqual([["[live] onSnapshot failed (TypeError)"]]);
  });
});

describe("F05b — what the app hears from the client", () => {
  /** A client whose tickets come from `answers`, one per attempt (the last repeats). */
  function ticketed(answers: (() => Response | Promise<Response>)[], extra: object = {}) {
    const fake = createFakeLive();
    let calls = 0;
    const at: number[] = [];
    const client = createLiveClient({
      api: createApiClient({
        baseUrl: MOCK_BASE_URL,
        getToken: () => "mock-access-1",
        fetch: async () => {
          at.push(Date.now());
          return answers[Math.min(calls++, answers.length - 1)]!();
        },
      }),
      WebSocket: fake.WebSocket,
      random: () => 0,
      ...extra,
    });
    clients.push(client);
    const story = liveStory({ dropId: DROP, startedAtMs: fake.serverNow() - 2_200_000 });
    fake.play({
      name: "a",
      dropId: DROP,
      subReplies: [{ messages: [story.snapshot(3410, 2200)] }],
      steps: [],
    });
    return { client, at, calls: () => calls };
  }
  const ticket = () =>
    Response.json({
      ticket: `t-${Math.random()}`,
      url: FAKE_LIVE_URL,
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
    });
  const problem =
    (status: number, code: string, headers: Record<string, string> = {}) =>
    () =>
      Response.json(
        { type: "about:blank", title: code, status, code },
        { status, headers: { "Content-Type": "application/problem+json", ...headers } },
      );

  it("onSnapshot gets the you held after the snapshot: one that came after the sub, else null", async () => {
    const fake = createFakeLive();
    const heard: [string, number, number | null][] = [];
    const client = createLiveClient({
      // 0.13.0 (B21): a ticket needs a session.
      api: createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => "mock-access-1" }),
      WebSocket: fake.WebSocket,
      validate: createSchemaValidator(),
      random: () => 0,
      onSnapshot: (dropId, snapshot, you) => heard.push([dropId, snapshot.seq, you?.seq ?? null]),
    });
    clients.push(client);
    const story = liveStory({ dropId: DROP, startedAtMs: fake.serverNow() - 2_200_000 });
    fake.play({
      name: "you first, then snapshot first",
      dropId: DROP,
      subReplies: [
        // The private channel can overtake the drop channel: its `you` is kept for the snapshot.
        { messages: [story.you(3410, 2200, { isLeader: true }), story.snapshot(3410, 2200)] },
        { messages: [story.snapshot(3416, 2216), story.you(3416, 2216)] },
      ],
      steps: [{ afterMs: 100, do: "send", messages: [story.bid(3415, 2215)] }],
    });
    const drop = follow(client);
    await run(500);
    expect(heard).toEqual([
      [DROP, 3410, 3410],
      [DROP, 3416, null], // the resync's `you` came after its snapshot
    ]);
    expect(drop.view.you?.seq).toBe(3416);
  });

  it("onDropChanged tells the app each start, postpone, close and cancel of a followed drop with the facts it carries, nothing else (F66b item 9; F71)", async () => {
    const fake = createFakeLive();
    const story = liveStory({ dropId: DROP, startedAtMs: fake.serverNow() - 2_200_000 });
    const other = liveStory({ dropId: OTHER, startedAtMs: fake.serverNow() - 2_200_000 });
    const told: [string, DropFacts][] = [];
    const listening = createLiveClient({
      api: createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => "mock-access-1" }),
      WebSocket: fake.WebSocket,
      validate: createSchemaValidator(),
      onDropChanged: (dropId, facts) => told.push([dropId, facts]),
    });
    clients.push(listening);
    fake.play({
      name: "a drop's life",
      dropId: DROP,
      subReplies: [{ messages: [] }],
      steps: [
        { afterMs: 300, do: "send", messages: [story.postponed(0, -600, 86_400)] },
        // After the postpone (seq 0), the start: a later message.
        { afterMs: 300, do: "send", messages: [{ ...story.started(), seq: 1 }] },
        { afterMs: 300, do: "send", messages: [story.lobbyTick(3410, 2200)] },
        { afterMs: 300, do: "send", messages: [story.closed(3411, 2210, "Meron_19")] },
      ],
    });
    fake.play({
      name: "cancelled",
      dropId: OTHER,
      subReplies: [{ messages: [] }],
      steps: [{ afterMs: 500, do: "send", messages: [other.cancelled(0, 2201)] }],
    });
    listening.subscribe(DROP, () => {}, { lifecycleOnly: true });
    listening.subscribe(OTHER, () => {}, { lifecycleOnly: true });
    await run(2000);
    const moved = story.postponed(0, -600, 86_400);
    expect(told.filter(([id]) => id === DROP).map(([, facts]) => facts)).toEqual([
      { startAt: moved.startAt, postponedFromStartAt: moved.postponedFromStartAt },
      { status: "LIVE" },
      { status: "AWARDED" }, // a close with a winner (with none: NO_WINNER)
    ]);
    expect(told.filter(([id]) => id === OTHER)).toEqual([[OTHER, { status: "CANCELLED" }]]);
  });

  it("onDropChanged: a pause and a resume (the status flips), a repeat told again, and a full sub's message while its snapshot is on its way (F66b review C1, L6)", async () => {
    const fake = createFakeLive();
    const story = liveStory({ dropId: DROP, startedAtMs: fake.serverNow() - 2_200_000 });
    const told: (string | undefined)[] = [];
    const listening = createLiveClient({
      api: createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => "mock-access-1" }),
      WebSocket: fake.WebSocket,
      validate: createSchemaValidator(),
      onDropChanged: (_dropId, facts) => told.push(facts.status),
    });
    clients.push(listening);
    fake.play({
      name: "a room whose snapshot is slow",
      dropId: DROP,
      // The snapshot answers 2 s after the sub: meanwhile the client awaits it and applies nothing.
      subReplies: [{ messages: [story.snapshot(3412, 2210)], delayMs: 2000 }],
      steps: [],
    });
    const drop = follow(listening, DROP);
    await run(300);
    fake.push(story.paused(3410, 2201));
    await run(100);
    fake.push(story.paused(3410, 2201)); // at least once (0.5.0): a repeat
    await run(100);
    fake.push(story.resumed(3411, 2205, 4000, 2252));
    await run(300);
    expect(drop.view.snapshot).toBeNull(); // still awaiting its snapshot
    expect(told).toEqual(["PAUSED", "PAUSED", "LIVE"]);
  });

  it("onDropChanged on a resync: a snapshot or lobby whose status or start differs from what the channel held tells it; the same one doesn't (F66b review L5; F71)", async () => {
    const fake = createFakeLive();
    const story = liveStory({ dropId: DROP, startedAtMs: fake.serverNow() - 2_200_000 });
    const told: DropFacts[] = [];
    const listening = createLiveClient({
      api: createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => "mock-access-1" }),
      WebSocket: fake.WebSocket,
      validate: createSchemaValidator(),
      onDropChanged: (_dropId, facts) => told.push(facts),
    });
    clients.push(listening);
    const live = story.snapshot(3410, 2200);
    fake.play({
      name: "a resync after a pause the socket missed",
      dropId: DROP,
      subReplies: [
        { messages: [live] },
        { messages: [{ ...story.snapshot(3410, 2201), status: "PAUSED" as const }] },
        { messages: [{ ...story.snapshot(3410, 2202), status: "PAUSED" as const }] },
      ],
      steps: [],
    });
    follow(listening, DROP);
    await run(500);
    expect(told).toEqual([]); // a channel's first snapshot isn't a change
    listening.resync(DROP);
    await run(500);
    expect(told).toEqual([{ status: "PAUSED" }]);
    listening.resync(DROP); // the same facts again: nothing new to tell
    await run(500);
    expect(told).toHaveLength(1);
  });

  it("onDropChanged on a resync whose status and start both changed: the move first (`{}`), then the status, so the status doesn't stamp the kept move again (F12i L2)", async () => {
    const fake = createFakeLive();
    const story = liveStory({ dropId: DROP, startedAtMs: fake.serverNow() + 60_000 });
    const told: DropFacts[] = [];
    const listening = createLiveClient({
      api: createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => "mock-access-1" }),
      WebSocket: fake.WebSocket,
      validate: createSchemaValidator(),
      onDropChanged: (_dropId, facts) => told.push(facts),
    });
    clients.push(listening);
    fake.play({
      name: "a resync after a postpone and a start the socket missed",
      dropId: DROP,
      subReplies: [
        { messages: [story.scheduled(-60)] },
        { messages: [story.snapshot(0, 10, { startAt: story.at(-30) })] },
      ],
      steps: [],
    });
    follow(listening, DROP);
    await run(500);
    listening.resync(DROP);
    await run(500);
    expect(told).toEqual([{}, { status: "LIVE" }]);
  });

  it("onDropChanged: a lobby that becomes the room (a join while live) with the same status tells nothing (review L1, Q1)", async () => {
    const fake = createFakeLive();
    const story = liveStory({ dropId: DROP, startedAtMs: fake.serverNow() - 2_200_000 });
    const told: DropFacts[] = [];
    const listening = createLiveClient({
      api: createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => "mock-access-1" }),
      WebSocket: fake.WebSocket,
      validate: createSchemaValidator(),
      onDropChanged: (_dropId, facts) => told.push(facts),
    });
    clients.push(listening);
    fake.play({
      name: "joined while live",
      dropId: DROP,
      subReplies: [
        { messages: [story.lobby(3410, 2200)] },
        { messages: [story.snapshot(3410, 2201)] },
      ],
      steps: [],
    });
    follow(listening, DROP);
    await run(500);
    listening.resync(DROP);
    await run(500);
    expect(told).toEqual([]);
  });

  it("onEnd fires once for a cancelled drop, not again on a repeat; a postpone ends nothing (0.13.34, no funding gate)", async () => {
    const fake = createFakeLive();
    const story = liveStory({ dropId: DROP, startedAtMs: fake.serverNow() - 2_200_000 });
    const ends: [string, string][] = [];
    const listening = createLiveClient({
      // 0.13.0 (B21): a ticket needs a session.
      api: createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => "mock-access-1" }),
      WebSocket: fake.WebSocket,
      validate: createSchemaValidator(),
      onEnd: (dropId, end) => ends.push([dropId, end.type]),
    });
    clients.push(listening);
    // Before the start: an admin moves it (0.13.34: every postpone is a new start).
    const upcoming = liveStory({ dropId: OTHER, startedAtMs: fake.serverNow() + 1_800_000 });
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
    const postponed = { ...upcoming.postponed(0, 0, 86_400), serverTime: scheduled.serverTime };
    fake.play({
      name: "cancelled",
      dropId: DROP,
      subReplies: [{ messages: [story.snapshot(3410, 2200)] }],
      steps: [
        { afterMs: 100, do: "send", messages: [story.cancelled(3410, 2201)] },
        // At least once (0.5.0): a repeat applies again but is the same end.
        { afterMs: 100, do: "send", messages: [story.cancelled(3410, 2201)] },
      ],
    });
    fake.play({
      name: "postponed",
      dropId: OTHER,
      subReplies: [{ messages: [scheduled] }],
      steps: [{ afterMs: 300, do: "send", messages: [postponed] }],
    });
    const drop = follow(listening, DROP);
    const other = follow(listening, OTHER);
    await run(1000);
    expect(drop.view.status).toBe("CANCELLED");
    expect(other.view.status).toBe("SCHEDULED");
    expect(other.view.moved).not.toBeNull(); // the move arrived (review Q3)
    expect(other.view.end).toBeNull();
    expect(ends).toEqual([[DROP, "cancelled"]]);
  });

  it("onTicketError gets each refused ticket's problem, never a network failure", async () => {
    const heard: unknown[] = [];
    const { client, calls } = ticketed(
      [
        problem(403, "FORBIDDEN"),
        () => Promise.reject(new TypeError("Failed to fetch")),
        problem(401, "UNAUTHENTICATED"),
        ticket,
      ],
      { onTicketError: (p: unknown) => heard.push(p) },
    );
    const drop = follow(client);
    await run(500 + 1000 + 2000 + 100);
    expect(calls()).toBe(4);
    expect(heard).toEqual([
      { code: "FORBIDDEN", status: 403, title: "FORBIDDEN" },
      { code: "UNAUTHENTICATED", status: 401, title: "UNAUTHENTICATED" },
    ]);
    expect(drop.view.connection).toBe("live");
  });

  it("a busy 503's Retry-After is the shortest wait before the next ticket (the backoff still applies when longer)", async () => {
    const { client, at, calls } = ticketed([
      problem(503, "INTERNAL", { "Retry-After": "5" }),
      problem(503, "INTERNAL", { "Retry-After": "1" }),
      ticket,
    ]);
    const drop = follow(client);
    await run(4999);
    expect(calls()).toBe(1); // not at the first backoff step (0.5 s)
    await run(1);
    expect(calls()).toBe(2);
    await run(1100);
    expect(calls()).toBe(3);
    // 5 s (Retry-After beats 0.5 s), then 1 s (the backoff's second step and Retry-After agree).
    expect([at[1]! - at[0]!, at[2]! - at[1]!]).toEqual([5000, 1000]);
    await run(50);
    expect(drop.view.connection).toBe("live");
  });
});

describe("close() is final (F05c)", () => {
  it("close() aborts a ticket request in flight: no socket, no retry, no onTicketError (F05c)", async () => {
    const { fake, client, tickets, onTicketError } = setupSlow([Infinity]);
    client.subscribe(DROP, () => {});
    await run(100);
    expect(tickets.sent).toHaveLength(1);
    expect(tickets.sent[0]!.signal.aborted).toBe(false);
    client.close();
    expect(tickets.sent[0]!.signal.aborted).toBe(true);
    await run(60_000);
    expect(tickets.sent).toHaveLength(1);
    expect(fake.connections).toHaveLength(0);
    expect(onTicketError).not.toHaveBeenCalled();
  });

  it("close() while the ticket request waits for its token: nothing goes out (F05c)", async () => {
    let release = (_token: string | null) => {};
    const token = new Promise<string | null>((resolve) => (release = resolve));
    const { fake, client, tickets } = setupSlow([Infinity], () => token);
    client.subscribe(DROP, () => {});
    await run(100);
    expect(tickets.sent).toEqual([]); // waiting for the session (a sign-in, a refresh)
    client.close();
    expect(vi.getTimerCount()).toBe(0); // its timeout went with it, though getToken still hangs
    release("next-identity-token");
    await run(60_000);
    expect(tickets.sent).toEqual([]);
    expect(fake.connections).toHaveLength(0);
  });

  it("the last follower leaving aborts the ticket request in flight (F05c)", async () => {
    const { client, tickets } = setupSlow([Infinity]);
    const stop = client.subscribe(DROP, () => {});
    await run(100);
    stop();
    await run(LIVE_TIMING.lingerMs + 10); // the channel is released mid-request
    expect(tickets.sent).toHaveLength(1);
    expect(tickets.sent[0]!.signal.aborted).toBe(true);
  });

  it("a closed client stays closed: subscribe opens nothing, its stop is safe, view is idle (F05c)", async () => {
    const { fake, client, story } = setup();
    fake.play({
      name: "a",
      dropId: DROP,
      subReplies: [{ messages: [story.snapshot(3410, 2200)] }],
      steps: [],
    });
    const before = follow(client);
    await run(1000);
    expect(before.view.connection).toBe("live");
    client.close();
    const idle = client.view(DROP);
    const listener = vi.fn();
    const stop = client.subscribe(DROP, listener);
    await run(10_000);
    expect(mock.log.filter((entry) => entry.op === "POST /live/ticket")).toHaveLength(1);
    expect(fake.connections).toHaveLength(1);
    expect(listener).not.toHaveBeenCalled();
    expect(client.view(DROP)).toBe(idle);
    expect(idle).toMatchObject({ connection: "connecting", snapshot: null });
    stop();
    stop();
    client.close(); // twice: nothing
  });

  it("close() from inside onSnapshot or a listener: no timer left, no later listener called (F05c)", async () => {
    for (const from of ["onSnapshot", "listener"] as const) {
      const fake = createFakeLive();
      const story = liveStory({ dropId: DROP, startedAtMs: fake.serverNow() - 2_200_000 });
      const nextPhaseAt = new Date(fake.serverNow() + 30_000).toISOString();
      fake.play({
        name: from,
        dropId: DROP,
        subReplies: [{ messages: [story.snapshot(3410, 2200, { nextPhaseAt })] }],
        steps: [],
      });
      let didClose = false;
      let calledAfterClose = 0;
      const client: LiveClient = createLiveClient({
        api: createApiClient({
          baseUrl: MOCK_BASE_URL,
          getToken: () => "mock-access-1",
          fetch: slowTickets([0]).fetch, // in memory: a real fetch keeps timers of its own (keep-alive)
        }),
        WebSocket: fake.WebSocket,
        random: () => 0,
        onSnapshot: () => {
          if (from !== "onSnapshot") return;
          client.close();
          didClose = true;
        },
      });
      clients.push(client);
      client.subscribe(DROP, () => {
        if (from !== "listener" || client.view(DROP).snapshot === null) return;
        client.close();
        didClose = true;
      });
      // A second component on the same drop.
      client.subscribe(DROP, () => {
        if (didClose) calledAfterClose += 1;
      });
      await run(1000);
      expect(fake.connections.map((connection) => connection.state)).toEqual(["closed"]);
      expect({ from, timers: vi.getTimerCount(), calledAfterClose }).toEqual({
        from,
        timers: 0,
        calledAfterClose: 0,
      });
    }
  });

  it("an outdated attempt ending doesn't lose the current one's abort (F05c)", async () => {
    const releases: ((token: string | null) => void)[] = [];
    const { client, tickets } = setupSlow(
      [Infinity],
      () => new Promise<string | null>((resolve) => releases.push(resolve)),
    );
    const stop = client.subscribe(DROP, () => {});
    await run(100);
    stop();
    await run(LIVE_TIMING.lingerMs + 10); // the first attempt is torn down, still waiting for its token
    client.subscribe(DROP, () => {}); // the second attempt
    await run(10);
    expect(releases).toHaveLength(2);
    releases[0]!(null); // the first one ends
    await run(10);
    expect(client.view(DROP).connection).toBe("connecting"); // its failure isn't the current attempt's
    client.close();
    releases[1]!(null);
    await run(10);
    expect(tickets.sent).toEqual([]);
  });

  it("a token wait that fails after close() is reported to nobody (F05c)", async () => {
    let fail = (_error: Error) => {};
    const token = new Promise<string | null>((_resolve, reject) => (fail = reject));
    const { client, tickets, onTicketError } = setupSlow([Infinity], () => token);
    client.subscribe(DROP, () => {});
    await run(100);
    client.close();
    fail(new Error("the sign-in failed"));
    await run(100);
    expect(onTicketError).not.toHaveBeenCalled();
    expect(tickets.sent).toEqual([]);
  });
});

describe("the ticket timeout and the session (F05d)", () => {
  /** A session working on a token: the request waits in getToken until it is settled. */
  function workingSession() {
    let done = () => {};
    let failed = (_error: Error) => {};
    const work = new Promise<void>((resolve, reject) => {
      done = resolve;
      failed = reject;
    });
    let working = true;
    const settle = (how: "resolves" | "rejects") => {
      working = false;
      if (how === "resolves") done();
      else failed(new Error("the refresh got no answer"));
    };
    const getToken = () =>
      work.then(
        () => "t",
        () => "t",
      );
    return { getToken, settle, waitForSession: () => (working ? work : null) };
  }

  it.each(["resolves", "rejects"] as const)(
    "the ticket timeout waits for the session, then gives the request 10 s (the wait %s)",
    async (how) => {
      const session = workingSession();
      const { client, tickets } = setupSlow([Infinity], session.getToken, session.waitForSession);
      client.subscribe(DROP, () => {});
      await run(13_000);
      expect(client.view(DROP).connection).toBe("connecting"); // a slow token isn't a dead network
      session.settle(how);
      await run(0);
      expect(tickets.sent).toHaveLength(1);
      await run(LIVE_TIMING.ticketTimeoutMs - 10);
      expect(tickets.sent[0]!.signal.aborted).toBe(false);
      await run(10);
      expect(tickets.sent[0]!.signal.aborted).toBe(true);
      expect(client.view(DROP).connection).toBe("offline");
    },
  );

  it("a session with nothing to wait for: abandoned after 10 s", async () => {
    const { client, tickets } = setupSlow(
      [Infinity],
      () => "t",
      () => null,
    );
    client.subscribe(DROP, () => {});
    await run(LIVE_TIMING.ticketTimeoutMs);
    expect(tickets.sent[0]!.signal.aborted).toBe(true);
    expect(client.view(DROP).connection).toBe("offline");
  });

  it("close() while waiting for the session leaves no timer, and the wait's end arms none", async () => {
    const session = workingSession();
    const { client, tickets } = setupSlow(
      [Infinity],
      () => new Promise<string | null>(() => {}), // the token wait outlasts that work (a second one follows it)
      session.waitForSession,
    );
    client.subscribe(DROP, () => {});
    await run(13_000);
    client.close();
    expect(vi.getTimerCount()).toBe(0);
    session.settle("resolves");
    await run(0);
    expect(vi.getTimerCount()).toBe(0);
    expect(tickets.sent).toEqual([]);
  });

  it("an attempt that ended during the wait isn't timed again when the wait ends", async () => {
    const session = workingSession(); // someone else's refresh: this ticket doesn't wait for it
    const { client, tickets } = setupSlow([12_000], () => "t", session.waitForSession);
    client.subscribe(DROP, () => {});
    await run(12_500); // answered at 12 s
    expect(tickets.sent[0]!.signal.aborted).toBe(false);
    client.close();
    await run(100);
    expect(vi.getTimerCount()).toBe(0);
    session.settle("resolves");
    await run(0);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("the ticket timeout is told when session work begins (F05f L1)", () => {
  /** A session at work in these windows ([from, to) ms from the test's start), which says when each one begins. */
  function sessionWork(...windows: (readonly [number, number])[]) {
    let current: Promise<void> | null = null;
    const listeners = new Set<() => void>();
    const begin = (ms: number) => {
      const work = new Promise<void>((resolve) => setTimeout(resolve, ms));
      current = work;
      void work.then(() => {
        if (current === work) current = null;
      });
      for (const listener of [...listeners]) listener();
    };
    for (const [from, to] of windows) {
      if (from === 0) begin(to);
      else setTimeout(() => begin(to - from), from);
    }
    return {
      listeners,
      waitForSession: () => current,
      onSessionWork: (began: () => void) => {
        listeners.add(began);
        return () => void listeners.delete(began);
      },
    };
  }
  function attemptWith(delayMs: number, ...windows: (readonly [number, number])[]) {
    const work = sessionWork(...windows);
    const made = setupSlow([delayMs], () => "t", work.waitForSession, work.onSessionWork);
    made.fake.play({
      name: "a",
      dropId: DROP,
      subReplies: [{ messages: [made.story.snapshot(3410, 2200)] }],
      steps: [],
    });
    const drop = follow(made.client);
    return { ...made, work, drop, aborted: () => made.tickets.sent[0]!.signal.aborted };
  }
  async function connects(made: ReturnType<typeof attemptWith>, afterMs: number) {
    await run(afterMs + 50);
    expect(made.aborted()).toBe(false);
    expect(made.drop.views.map(({ view }) => view.connection)).not.toContain("offline");
    expect(made.drop.view.connection).toBe("live");
  }
  async function abortsAt(made: ReturnType<typeof attemptWith>, atMs: number) {
    await run(atMs - 1);
    expect(made.aborted()).toBe(false);
    await run(1);
    expect(made.aborted()).toBe(true);
  }

  it.each([1, 300, 900, 7000, 9500, 9999, 13_000])(
    "work that ends at %i ms, then 9.9 s of network, connects",
    async (endsAt) => {
      await connects(attemptWith(endsAt + 9900, [0, endsAt]), endsAt + 9900);
    },
  );

  it.each([1, 300, 900, 7000, 9999, 13_000])(
    "work that ends at %i ms gives the request 10 s from then, no more",
    async (endsAt) => {
      await abortsAt(attemptWith(Infinity, [0, endsAt]), endsAt + 10_000);
    },
  );

  it.each([
    [6100, 800, 4000],
    [9050, 600, 1000],
    [5200, 700, 5000],
    [9998, 1, 1000],
    [6000, 6000, 6000],
  ])(
    "a slow 401 (%i ms), a refresh (%i ms) and a slow resend (%i ms) connects",
    async (first, refresh, resend) => {
      const total = first + refresh + resend;
      await connects(attemptWith(total, [first, first + refresh]), total);
    },
  );

  it("20 s idle in all, however often unrelated work comes", async () => {
    // Idle 8 s, 8 s, then the 4 s that are left.
    await abortsAt(attemptWith(Infinity, [8000, 9000], [17_000, 18_000], [26_000, 27_000]), 22_000);
  });

  it("work that follows work is waited for to the end of the last", async () => {
    await abortsAt(attemptWith(Infinity, [0, 5000], [4000, 12_000]), 22_000);
  });

  it("a hung ticket with no work: 10 s", async () => {
    await abortsAt(attemptWith(Infinity), 10_000);
  });

  it("throttled timers don't stretch the 10 s (LC2)", async () => {
    const schedule = globalThis.setTimeout;
    const throttled = vi
      .spyOn(globalThis, "setTimeout")
      .mockImplementation(((run: () => void, ms = 0) =>
        schedule(run, Math.ceil(ms / 2000) * 2000)) as typeof setTimeout);
    await abortsAt(attemptWith(Infinity), 10_000);
    throttled.mockRestore();
  });

  it("frozen past the 10 s, a hung ticket ends as the page thaws (LC2)", async () => {
    const startedAt = Date.now();
    const schedule = globalThis.setTimeout;
    // Frozen from 1 s to 25.5 s: what falls due meanwhile fires at the thaw.
    const frozen = vi.spyOn(globalThis, "setTimeout").mockImplementation(((
      run: () => void,
      ms = 0,
    ) => {
      const at = Date.now() - startedAt;
      const due = at + ms;
      return schedule(run, due > 1000 && due < 25_500 ? 25_500 - at : ms);
    }) as typeof setTimeout);
    await abortsAt(attemptWith(Infinity), 25_500);
    frozen.mockRestore();
  });

  it.each([
    [14_999, 800, 6000],
    [25_499, 800, 1000],
    [25_499, 800, 9900],
  ])(
    "a 401 at %i ms handled before the overdue timer, work for %i ms: the resend (%i ms) still has its 10 s (S-1)",
    async (handledAt, refresh, resend) => {
      const schedule = globalThis.setTimeout;
      let first = true;
      // The attempt's first 10 s timer is late (a frozen or throttled page): the 401's task runs before it.
      const late = vi.spyOn(globalThis, "setTimeout").mockImplementation(((
        run: () => void,
        ms = 0,
      ) => {
        const overdue = first && ms === 10_000;
        if (overdue) first = false;
        return schedule(run, overdue ? 30_000 : ms);
      }) as typeof setTimeout);
      const total = handledAt + refresh + resend;
      await connects(attemptWith(total, [handledAt, handledAt + refresh]), total);
      late.mockRestore();
    },
  );

  it("work announced again while the timer is stopped isn't counted as idle (Q2)", async () => {
    // Idle 8 s, work to 14 s, then a whole 10 s.
    await abortsAt(attemptWith(Infinity, [8000, 12_000], [11_000, 14_000]), 24_000);
  });

  it("without onSessionWork, work is still seen when the timeout fires (Q2)", async () => {
    const work = sessionWork([6000, 13_000]);
    const { client, tickets } = setupSlow([Infinity], () => "t", work.waitForSession);
    client.subscribe(DROP, () => {});
    await run(22_999);
    expect(tickets.sent[0]!.signal.aborted).toBe(false);
    await run(1);
    expect(tickets.sent[0]!.signal.aborted).toBe(true);
  });

  it("an answered attempt leaves no timer and no listener (LC8)", async () => {
    const made = attemptWith(500);
    await run(200);
    expect(made.work.listeners.size).toBe(1);
    await run(500);
    expect(made.work.listeners.size).toBe(0);
    made.client.close();
    await run(100); // the fake socket delivers its close; the ticket's timer would wait until 10 s
    expect(vi.getTimerCount()).toBe(0);
  });

  it("close() leaves no timer and no listener, during work and without it", async () => {
    const idle = attemptWith(Infinity);
    await run(3000);
    idle.client.close();
    expect(idle.work.listeners.size).toBe(0);
    expect(vi.getTimerCount()).toBe(0);

    const working = attemptWith(Infinity, [0, 5000]);
    await run(1000);
    working.client.close();
    expect(working.work.listeners.size).toBe(0);
    await run(4000); // the work ends: nothing is armed
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("contract 0.6.0–0.10.0 (F05g)", () => {
  const notFound = (dropId: string) => ({
    type: "error" as const,
    code: "NOT_FOUND" as const,
    dropId,
    serverTime: new Date(Date.now()).toISOString(),
  });

  it("R2: NOT_FOUND stops the sub for that drop: no resub, no replace, on this socket or the next", async () => {
    const { fake, client, story } = setup();
    fake.play({
      name: "unknown",
      dropId: DROP,
      subReplies: [{ messages: [notFound(DROP)] }],
      steps: [],
    });
    const other = liveStory({ dropId: OTHER, startedAtMs: story.startedAtMs });
    fake.play({
      name: "other",
      dropId: OTHER,
      subReplies: [{ messages: [other.snapshot(3410, 2200)] }],
      steps: [],
    });
    const unknown = follow(client);
    const known = follow(client, OTHER);
    await run(50);
    expect(unknown.view.stopped).toBe("notFound");
    expect(known.view.stopped).toBeNull();
    await run(30_000); // the snapshot wait (5 s) would have replaced the socket and sent sub again
    expect(fake.subs(DROP)).toBe(1);
    expect(fake.connections).toHaveLength(1);
    fake.drop(); // a new socket subscribes the drops it can serve only
    await run(LIVE_TIMING.backoffMs[0] + 50);
    expect(fake.connections).toHaveLength(2);
    expect(fake.subs(OTHER)).toBe(2);
    expect(fake.subs(DROP)).toBe(1);
    expect(unknown.view.stopped).toBe("notFound");
    expect(known.view.connection).toBe("live");
  });

  it("R2: TOO_MANY_SUBSCRIPTIONS is logged by its code, and the drop isn't marked not found", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const { fake, client } = setup();
    fake.play({
      name: "full",
      dropId: DROP,
      subReplies: [{ messages: [{ ...notFound(DROP), code: "TOO_MANY_SUBSCRIPTIONS" }] }],
      steps: [],
    });
    const drop = follow(client);
    await run(50);
    expect(drop.view.stopped).toBeNull();
    expect(error).toHaveBeenCalledWith("[live] the server refused a sub: TOO_MANY_SUBSCRIPTIONS");
  });

  it("R3: after close 4409 no ticket and no socket, whatever the wait; the view says replaced", async () => {
    const api = createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => "mock-access-1" });
    const post = vi.spyOn(api, "POST");
    const fake = createFakeLive();
    const client = createLiveClient({ api, WebSocket: fake.WebSocket, random: () => 0 });
    clients.push(client);
    const story = liveStory({ dropId: DROP, startedAtMs: fake.serverNow() - 2_200_000 });
    fake.play({
      name: "room",
      dropId: DROP,
      subReplies: [{ messages: [story.snapshot(3410, 2200)] }],
      steps: [],
    });
    const drop = follow(client);
    await run(50);
    expect(drop.view.connection).toBe("live");
    fake.drop(4409);
    await run(120_000);
    expect(post).toHaveBeenCalledTimes(1);
    expect(fake.connections).toHaveLength(1);
    expect(drop.view.stopped).toBe("replaced");
    // Another drop followed on this client doesn't connect either.
    const other = follow(client, OTHER);
    await run(10_000);
    expect(fake.connections).toHaveLength(1);
    expect(other.view.stopped).toBe("replaced");
  });

  // drop-backend's one client rule (30 Nov): a 4409 can reach a socket this client already replaced (the server's close
  // racing the client's own). That socket's handlers belong to an old generation: the client stays on its new socket.
  it("R3: a 4409 on a socket the client already replaced is ignored: still connected, never replaced (F55)", async () => {
    const fake = createFakeLive({ validateClient: createSchemaValidator("ClientMessage") });
    const sockets: LiveSocket[] = [];
    // The fake's constructor, keeping each socket so the test can deliver a late close to the replaced one (review Q5).
    const KeepingWebSocket = function (url: string) {
      const socket = new fake.WebSocket(url);
      sockets.push(socket);
      return socket;
    } as unknown as LiveSocketConstructor;
    const api = createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => "mock-access-1" });
    const post = vi.spyOn(api, "POST");
    const client = createLiveClient({
      api,
      WebSocket: KeepingWebSocket,
      validate: createSchemaValidator(),
      random: () => 0,
    });
    clients.push(client);
    const story = liveStory({ dropId: DROP, startedAtMs: fake.serverNow() - 2_200_000 });
    fake.play(silentScript(story));
    const drop = follow(client);
    await run(1000);
    // The silent socket is replaced (two pings unanswered), and the new one is live.
    await run(6_000 + LIVE_TIMING.backoffMs[0] + 100);
    expect(fake.connections).toHaveLength(2);
    expect(fake.connections[0]!.state).toBe("closed");
    expect(drop.view.connection).toBe("live");
    const tickets = post.mock.calls.length;

    // A late close on the replaced socket, called on the socket itself (its handler's `this`). The fake already closed it
    // with the client's 4000; in the real race the server's 4409 is that socket's one close event, which this stands in
    // for (reviews L3, Q5).
    const replaced = sockets[0]! as WebSocket;
    replaced.onclose?.({ code: 4409, reason: "", wasClean: true } as CloseEvent);
    await run(30_000);
    expect(drop.view.stopped).toBeNull();
    expect(drop.view.connection).toBe("live");
    expect(fake.connections).toHaveLength(2);
    expect(fake.connections[1]!.state).toBe("open");
    expect(post).toHaveBeenCalledTimes(tickets);
  });

  it.each([1000, 1006, 1008, 1011, 1012, 1013, 4401])(
    "R3: after close %i it reconnects with a new ticket (only 4409 stops it)",
    async (code) => {
      const { fake, client, story } = setup();
      fake.play({
        name: "room",
        dropId: DROP,
        subReplies: [{ messages: [story.snapshot(3410, 2200)] }],
        steps: [],
      });
      const drop = follow(client);
      await run(50);
      fake.drop(code);
      await run(LIVE_TIMING.backoffMs[0] + 50);
      expect(fake.connections).toHaveLength(2);
      expect(drop.view.connection).toBe("live");
      expect(drop.view.stopped).toBeNull();
    },
  );
});

describe("resync: the user's state again after joining while watching (F07a)", () => {
  /** A scheduled drop the user watched before joining: the first `sub` says spectator, the next says registered. */
  function joinedWhileWatching() {
    const { fake, client, story } = setup();
    fake.play({
      name: "joined while watching",
      dropId: DROP,
      subReplies: [
        { messages: [story.scheduled(-600, { isRegistered: false })] },
        {
          messages: [
            story.scheduled(-599),
            story.you(0, -599, {
              bidsUsed: 0,
              spentSantim: 1000,
              nextBidNumber: 1,
              nextFeeSantim: 200,
              balanceSantim: 7500,
            }),
          ],
        },
      ],
      steps: [],
    });
    return { fake, client, story };
  }

  it("one more sub on the open socket: the fresh snapshot and the user's you", async () => {
    const { fake, client } = joinedWhileWatching();
    const drop = follow(client);
    await run(300);
    expect(fake.subs(DROP)).toBe(1);
    expect(drop.view.snapshot).toMatchObject({ status: "SCHEDULED", isRegistered: false });
    expect(drop.view.you).toBeNull();

    client.resync(DROP);
    await run(300);
    expect(fake.subs(DROP)).toBe(2);
    expect(drop.view.snapshot).toMatchObject({ status: "SCHEDULED", isRegistered: true });
    expect(drop.view.you).toMatchObject({ isRegistered: true, balanceSantim: 7500 });
    expect(drop.view.connection).toBe("live");
    // Answered: nothing more goes out (a second ask while it waited is the test above, F06c B2).
    await run(3000);
    expect(fake.subs(DROP)).toBe(2);
  });

  it("a resync asked while a sub awaits: one more sub once its snapshot is in, and the newer you wins (F06c B2)", async () => {
    // F07b review L2: the room's re-sub after a top-up's PAID must not be lost to a sub already on its way (the
    // reconnect after telebirr), whose answer can predate the credit.
    const { fake, client, story } = setup();
    fake.play({
      name: "paid while a sub awaits",
      dropId: DROP,
      subReplies: [
        {
          delayMs: 1000,
          messages: [story.snapshot(3411, 2200), story.you(3411, 2200, { balanceSantim: 400 })],
        },
        {
          delayMs: 500,
          messages: [story.snapshot(3411, 2201), story.you(3411, 2201, { balanceSantim: 5400 })],
        },
      ],
      steps: [],
    });
    const drop = follow(client);
    await run(300);
    expect(fake.subs(DROP)).toBe(1);
    client.resync(DROP); // the first sub's answer isn't in
    client.resync(DROP); // asked twice: still one more sub
    await run(300);
    expect(fake.subs(DROP)).toBe(1);
    await run(500); // the first answer is in (1 s after its sub), the second not yet (0.5 s after its own)
    expect(fake.subs(DROP)).toBe(2);
    // Between the two answers: the first one's `you` (the server's word before the credit), never an older state.
    expect(drop.view.you).toMatchObject({ balanceSantim: 400 });
    await run(600);
    expect(drop.view.you).toMatchObject({ balanceSantim: 5400 });
    await run(3000);
    expect(fake.subs(DROP)).toBe(2);
  });

  it("nothing for a drop nobody follows, before a socket is open, or on a closed client", async () => {
    const { fake, client } = joinedWhileWatching();
    client.resync(DROP); // not followed
    follow(client);
    client.resync(DROP); // the ticket is still on its way: the socket's own sub will ask
    await run(300);
    expect(fake.subs(DROP)).toBe(1);
    client.resync(OTHER);
    await run(300);
    expect(fake.subs(OTHER)).toBe(0);
    expect(fake.subs(DROP)).toBe(1);
    client.close();
    client.resync(DROP);
    await run(300);
    expect(fake.subs(DROP)).toBe(1);
  });

  it("the scheduled story's messages are valid against the contract", () => {
    const validate = createSchemaValidator();
    const story = liveStory({ dropId: DROP, startedAtMs: CLIENT_NOW + 600_000 });
    expect(validate(story.scheduled(-600))).toBeNull();
    expect(
      validate(story.scheduled(-600, { isRegistered: false, registeredCount: 2141 })),
    ).toBeNull();
  });
});

// F23 AC 3: contract 0.13's socket rules (B21, B25): the lobby, lifecycle-only subs, a postpone that moves the start,
// a paused clock from `remainingMs`, the ping cadence and the missed pongs, and no ticket without a session.
describe("contract 0.13 (F23)", () => {
  it("a lobby answers the sub and its ticks replace it: the view is the lobby's clock and counts, no room", async () => {
    const { fake, client, story } = setup();
    fake.play({
      name: "lobby",
      dropId: DROP,
      subReplies: [{ messages: [story.lobby(3410, 2200)] }],
      steps: [
        {
          afterMs: 1000,
          do: "send",
          messages: [story.lobbyTick(3411, 2201, { registeredCount: 1290 })],
        },
      ],
    });
    const drop = follow(client);
    await run(500);
    expect(drop.view).toMatchObject({ mode: "lobby", snapshot: null, you: null, status: "LIVE" });
    expect(drop.view.lobby).toMatchObject({
      bidCount: 3410,
      registeredCount: 1284,
      joinOpen: true,
    });
    expect(drop.view.connection).toBe("live");
    await run(1000);
    expect(drop.view.lobby).toMatchObject({
      type: "lobby.tick",
      bidCount: 3411,
      registeredCount: 1290,
    });
    // The clock: the tick's deadline (2201 + 52 s) on the server's clock.
    expect(Math.round(drop.view.remainingMs(Date.now())! / 1000)).toBe(52);
    // No snapshot wait replaced the socket: the lobby answered the sub.
    await run(10_000);
    expect(fake.connections).toHaveLength(1);
    expect(fake.subs(DROP)).toBe(1);
  });

  it("a lifecycle message ahead of the lobby's seq isn't a gap (no re-sub); on a room sub it is one", async () => {
    const lobby = setup();
    lobby.fake.play({
      name: "lobby-ahead",
      dropId: DROP,
      subReplies: [{ messages: [lobby.story.lobby(3410, 2200)] }],
      steps: [{ afterMs: 500, do: "send", messages: [lobby.story.paused(3415, 2201)] }],
    });
    const inLobby = follow(lobby.client);
    await run(2000);
    expect(lobby.fake.subs(DROP)).toBe(1);
    expect(inLobby.view.lobby).toMatchObject({ status: "PAUSED" });
    expect(inLobby.view.remainingMs(Date.now())).toBe(52_000); // the pause's own remainingMs
    lobby.client.close();

    const room = setup();
    room.fake.play({
      name: "room-ahead",
      dropId: DROP,
      subReplies: [{ messages: [room.story.snapshot(3410, 2200)] }],
      steps: [{ afterMs: 500, do: "send", messages: [room.story.paused(3415, 2201)] }],
    });
    follow(room.client);
    await run(2000);
    expect(room.fake.subs(DROP)).toBe(2); // the gap's re-sub
  });

  it("a lifecycle-only sub (SCHEDULED, not joined) never replaces its socket in 30 s, and takes its lifecycle messages", async () => {
    const { fake, client, story } = setup();
    fake.play({
      name: "lifecycle-only",
      dropId: DROP,
      subReplies: [{ messages: [] }],
      steps: [{ afterMs: 20_000, do: "send", messages: [story.postponed(0, -600, 86_400)] }],
    });
    const views: LiveDrop[] = [];
    client.subscribe(DROP, () => views.push(client.view(DROP)), { lifecycleOnly: true });
    await run(1000);
    expect(client.view(DROP).connection).toBe("live"); // its pongs are its sign of life (review Q1, L2)
    for (let s = 1; s < 30; s += 1) {
      await run(1000);
      expect(client.view(DROP).connection, `at ${s + 1} s`).toBe("live");
    }
    expect(fake.connections).toHaveLength(1);
    expect(fake.connections[0]!.state).toBe("open");
    expect(fake.subs(DROP)).toBe(1);
    expect(client.view(DROP).moved).toMatchObject({ startAt: story.at(86_400) });
    expect(client.view(DROP).end).toBeNull();
  });

  it("postponed moves the room's start and ends nothing; an older server's without a start: one sub, its snapshot decides (0.13.34; review L1)", async () => {
    const { fake, client, story } = setup();
    fake.play({
      name: "moved",
      dropId: DROP,
      subReplies: [{ messages: [story.scheduled(-600)] }],
      steps: [{ afterMs: 500, do: "send", messages: [story.postponed(0, -599, 86_400)] }],
    });
    const drop = follow(client);
    await run(1500);
    expect(drop.view.status).toBe("SCHEDULED");
    expect(drop.view.snapshot?.startAt).toBe(story.at(86_400));
    expect(drop.view.moved).toMatchObject({ postponedFromStartAt: story.at(0) });
    expect(drop.view.end).toBeNull();
    // Once it starts, the move is history (review Q5).
    fake.push(story.started());
    await run(500);
    expect(drop.view.status).toBe("LIVE");
    expect(drop.view.moved).toBeNull();
    client.close();

    // Without the contract's validator (a production build): the drop-state branch itself is what answers.
    const old = setup({}, () => 0, false);
    const rejected = vi.spyOn(console, "error");
    old.fake.play({
      name: "funding-gate",
      dropId: DROP,
      subReplies: [
        { messages: [old.story.scheduled(-1800)] },
        { messages: [old.story.scheduled(-1800, { status: "POSTPONED" })] },
      ],
      steps: [
        {
          afterMs: 500,
          do: "send",
          messages: [gatePostpone(old.story.postponed(0, -1799, 86_400))],
        },
      ],
    });
    const gated = follow(old.client);
    await run(3000);
    expect(old.fake.subs(DROP)).toBe(2); // the first and exactly one resubscribe
    expect(gated.view.status).toBe("POSTPONED"); // the older server's snapshot: the waiting room leaves for the result
    expect(gated.view.end).toBeNull(); // never an end
    expect(gated.view.moved).toBeNull(); // never a start it hasn't got
    expect(gated.view.snapshot?.startAt).toBe(old.story.at(0));
    expect(rejected).not.toHaveBeenCalled();
    rejected.mockRestore();
  });

  it("a paused room reads the clock's time left from the pause's remainingMs", async () => {
    const { fake, client, story } = setup();
    fake.play({
      name: "paused",
      dropId: DROP,
      subReplies: [{ messages: [story.snapshot(3410, 2200)] }],
      steps: [{ afterMs: 500, do: "send", messages: [story.paused(3410, 2201, 41_250)] }],
    });
    const drop = follow(client);
    await run(1500);
    expect(drop.view.status).toBe("PAUSED");
    expect(drop.view.remainingMs(Date.now())).toBe(41_250);
    await run(10_000);
    expect(drop.view.remainingMs(Date.now())).toBe(41_250); // frozen
  });

  it("pings every 2 s while a followed drop runs and the page is visible, every 5 s otherwise", async () => {
    const running = setup();
    running.fake.play({
      name: "running",
      dropId: DROP,
      subReplies: [{ messages: [running.story.snapshot(3410, 2200)] }],
      steps: [],
    });
    follow(running.client);
    await run(100);
    const at0 = running.fake.received.filter((m) => m.type === "ping").length;
    await run(10_000);
    expect(running.fake.received.filter((m) => m.type === "ping").length - at0).toBe(5);
    running.client.close();

    const scheduled = setup();
    scheduled.fake.play({
      name: "scheduled",
      dropId: DROP,
      subReplies: [{ messages: [scheduled.story.scheduled(-600)] }],
      steps: [],
    });
    const quiet = follow(scheduled.client);
    await run(100);
    const s0 = scheduled.fake.received.filter((m) => m.type === "ping").length;
    for (let s = 0; s < 10; s += 1) {
      await run(1000);
      // The stale timer stretches with the cadence: no stale between the 5 s pongs (review L2).
      expect(quiet.view.connection, `at ${s + 1} s`).toBe("live");
    }
    expect(scheduled.fake.received.filter((m) => m.type === "ping").length - s0).toBe(2);
  });

  it("asks for no ticket without a session; the session's sign-in work wakes it and it connects", async () => {
    const fake = createFakeLive({ validateClient: createSchemaValidator("ClientMessage") });
    let token: string | null = null;
    let wake: (() => void) | undefined;
    const client = createLiveClient({
      api: createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => token }),
      WebSocket: fake.WebSocket,
      validate: createSchemaValidator(),
      random: () => 0,
      hasSession: () => token !== null,
      waitForSession: () => null,
      onSessionWork: (began) => {
        wake = began;
        return () => (wake = undefined);
      },
    });
    clients.push(client);
    const drop = follow(client);
    await run(5000);
    expect(drop.view.stopped).toBe("noSession");
    expect(fake.connections).toHaveLength(0);
    expect(mock.log.filter((entry) => entry.op === "POST /live/ticket")).toEqual([]);

    token = "mock-access-1";
    wake?.();
    await run(1000);
    expect(fake.connections).toHaveLength(1);
    expect(drop.view.stopped).toBeNull();
  });

  it("maxBids comes from you.maxBids (B20), else the ladder's length", async () => {
    const { fake, client, story } = setup();
    fake.play({
      name: "max-bids",
      dropId: DROP,
      subReplies: [{ messages: [story.snapshot(3410, 2200)] }],
      steps: [{ afterMs: 500, do: "send", messages: [story.you(3410, 2200, { maxBids: 8 })] }],
    });
    const drop = follow(client);
    await run(200);
    expect(drop.view.maxBids).toBe(10);
    await run(1000);
    expect(drop.view.maxBids).toBe(8);
  });

  it("at the idle cadence a healthy socket on 3G jitter (100 / 1400 ms down) isn't replaced (review L1)", async () => {
    let down = 0;
    const { fake, client, story } = setup({
      latencyMs: (direction) => (direction === "down" ? ((down += 1) % 2 === 0 ? 1400 : 100) : 50),
    });
    fake.play({
      name: "jitter",
      dropId: DROP,
      subReplies: [{ messages: [story.scheduled(-600)] }],
      steps: [],
    });
    follow(client);
    await run(30_000);
    expect(fake.connections).toHaveLength(1);
  });

  it("a fresh paused lobby doesn't read an older pause's remainingMs; a tick sent before the pause is ignored (review L3)", async () => {
    const { fake, client, story } = setup();
    fake.play({
      name: "lobby-pauses",
      dropId: DROP,
      subReplies: [
        { messages: [story.lobby(3410, 2200)] },
        {
          messages: [
            story.lobby(3410, 2260, {
              status: "PAUSED",
              pausedAt: story.at(2250),
              deadlineAt: story.at(2270),
            }),
          ],
        },
      ],
      steps: [
        { afterMs: 500, do: "send", messages: [story.paused(3410, 2201, 41_250)] },
        // A tick from before the pause, delivered after it (reordered around a handover): older, ignored.
        { afterMs: 600, do: "send", messages: [story.lobbyTick(3410, 2200)] },
      ],
    });
    const drop = follow(client);
    await run(1000);
    expect(drop.view.lobby).toMatchObject({ status: "PAUSED" });
    expect(drop.view.remainingMs(Date.now())).toBe(41_250);
    // A re-sub (say after a reconnect) is answered with the lobby of a later pause: 20 s left, not the old 41.25 s.
    client.resync(DROP);
    await run(500);
    expect(drop.view.pause).toBeNull();
    expect(drop.view.remainingMs(Date.now())).toBe(20_000);
  });

  it("closed outside the room: the view's status is CLOSED and pings slow to the idle cadence (review L4)", async () => {
    const { fake, client, story } = setup();
    fake.play({
      name: "lobby-closed",
      dropId: DROP,
      subReplies: [{ messages: [story.lobby(3410, 2200)] }],
      steps: [{ afterMs: 500, do: "send", messages: [story.closed(3410, 2201, "Meron_19")] }],
    });
    const drop = follow(client);
    await run(1000);
    expect(drop.view.status).toBe("CLOSED");
    expect(drop.view.end).toMatchObject({ type: "closed" });
  });
});
