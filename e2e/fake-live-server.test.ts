// AC 1 (F05b): F05a's live client in Node on the real fake live server — real sockets and real time, the contract's
// validator on every server message (client side) and every client frame (server side). Tickets come from the shared
// mock's own handler (`MockApi.fetch`, nothing intercepted), pointing at the server in this test's scope.
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createApiClient } from "../packages/api/src/client";
import { MOCK_BASE_URL } from "../packages/api/src/constants";
import { createMockApi } from "../packages/api/src/mocks/index";
import { createLiveClient, type LiveClient } from "../packages/live/src/client";
import { createSchemaValidator } from "../packages/live/src/validate";
import type { LiveDrop } from "../packages/live/src/view";
import { startFakeLiveServer, type FakeLiveServer } from "./fake-live-server";

const DROP = "d0000000-0000-4000-8000-0000000a1700";

let server: FakeLiveServer;
beforeAll(async () => {
  server = await startFakeLiveServer({ port: 0 });
});
afterAll(() => server.close());

let clients: LiveClient[] = [];
let errors: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  errors = vi.spyOn(console, "error");
});
afterEach(() => {
  for (const client of clients) client.close();
  clients = [];
  // Nothing the contract rejects, on either side.
  expect(errors).not.toHaveBeenCalled();
  errors.mockRestore();
});

let scopes = 0;
/** A live client with its own scope on the server and its own mock API (tickets → the server, in that scope). */
function connect() {
  const scope = `ac1-${++scopes}`;
  const mock = createMockApi({ liveUrl: `${server.url}?scope=${scope}` });
  const client = createLiveClient({
    api: createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => null, fetch: mock.fetch }),
    validate: createSchemaValidator(),
    allowLoopbackWs: true,
  });
  clients.push(client);
  return { scope, client, mock, state: () => server.state(scope) };
}

/** Follow a drop: every view the client publishes, with the time it came. */
function follow(client: LiveClient, dropId = DROP) {
  const views: { at: number; view: LiveDrop }[] = [];
  client.subscribe(dropId, () => views.push({ at: Date.now(), view: client.view(dropId) }));
  return {
    views,
    get view() {
      return client.view(dropId);
    },
  };
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
async function until<T>(what: string, read: () => T, timeoutMs = 5000): Promise<NonNullable<T>> {
  const end = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value as NonNullable<T>;
    if (Date.now() > end) throw new Error(`timed out waiting for ${what}`);
    await sleep(10);
  }
}

describe("AC 1 — the F05a client on the real fake live server", () => {
  it("the gap script sends one resubscribe and ends on the fresh snapshot plus bid 3417", async () => {
    const { scope, client, state } = connect();
    server.control({ scope, do: "play", script: "gap", dropId: DROP });
    const drop = follow(client);
    await until("bid 3417 and its you", () => drop.view.you?.seq === 3417);
    await sleep(300); // the script's last step: 3417 again, 100 ms later

    expect(state().subs).toEqual({ [DROP]: 2 });
    const { snapshot, you, connection } = drop.view;
    expect(connection).toBe("live");
    expect(snapshot).toMatchObject({ seq: 3417, bidCount: 3417, leaderHandle: "Meron_19" });
    expect(snapshot!.recentBids.map((row) => row.seq)).toEqual([
      3417, 3416, 3415, 3414, 3413, 3412,
    ]);
    expect(you).toMatchObject({ seq: 3417, isLeader: false });
    // The resync cleared the user's 3412 `you` until the server's own (005), then 3416's, then 3417's.
    const yous = drop.views
      .map(({ view }) => view.you?.seq ?? null)
      .filter((seq, i, all) => i === 0 || seq !== all[i - 1]);
    expect(yous).toEqual([null, 3412, null, 3416, 3417]);
    expect(state().connections).toHaveLength(1);
    expect(state().violations).toEqual([]);
  });

  it(
    "the disconnect script goes stale within 3 s and live again on a fresh snapshot, with a new ticket",
    { timeout: 25_000 },
    async () => {
      const { scope, client, state } = connect();
      server.control({ scope, do: "play", script: "disconnect", dropId: DROP });
      const drop = follow(client);
      await until("bid 3411", () => drop.view.snapshot?.seq === 3411);
      await until("the drop", () => state().connections[0]?.closedAt);
      const stale = await until("stale", () =>
        drop.views.find(({ view }) => view.connection === "stale"),
      );
      // Stale 3 s after the last frame the server sent before the drop. Timers fire late under load (90 ms seen in
      // `pnpm check`), so 150 ms of slack — a stale at 3.4 s still fails.
      const lastSentAt = state().connections[0]!.lastSentAt!;
      expect(stale.at - lastSentAt).toBeGreaterThanOrEqual(3000 - 5);
      expect(stale.at - lastSentAt).toBeLessThanOrEqual(3000 + 150);
      const beforeStale = drop.views
        .filter(({ at }) => at < stale.at)
        .map(({ view }) => view.connection);
      expect(new Set(beforeStale.slice(1))).toEqual(new Set(["live"]));

      // The server refuses for 5 s; the backoff (0.5, 1, 2, 4 s) gets through after it, on a fresh snapshot.
      await until(
        "live on 3420",
        () => drop.view.connection === "live" && drop.view.snapshot?.seq === 3420,
        15_000,
      );
      const connections = state().connections;
      expect(connections[0]!.state).toBe("closed");
      expect(connections.at(-1)!.state).toBe("open");
      expect(connections.slice(1, -1).every((c) => c.state === "refused")).toBe(true);
      const tickets = connections.map((c) => c.ticket);
      expect(new Set(tickets).size).toBe(tickets.length);
      expect(tickets[0]).toBe("mock-ticket-1");
      expect(state().subs).toEqual({ [DROP]: 2 });
      expect(state().violations).toEqual([]);
    },
  );
});

describe("the fake live server", () => {
  /** A raw socket to the server: what opened, what arrived, how it closed. */
  function raw(query: string) {
    const socket = new WebSocket(`${server.url}?${query}`);
    const seen = { opened: false, closed: null as number | null, messages: [] as unknown[] };
    socket.onopen = () => (seen.opened = true);
    socket.onmessage = (event) => seen.messages.push(JSON.parse(String(event.data)));
    socket.onclose = (event) => (seen.closed = event.code);
    return { socket, seen };
  }

  it("a refused connection fails the handshake: it never opens", async () => {
    server.control({ scope: "refused", do: "refuse", ms: 2000 });
    const { seen } = raw("scope=refused&ticket=t-1");
    await until("the close", () => seen.closed !== null);
    expect(seen).toMatchObject({ opened: false, closed: 1006 });
    expect(server.state("refused").connections.map((c) => c.state)).toEqual(["refused"]);
  });

  it("scopes are isolated: a drop in one leaves another's socket open", async () => {
    const a = raw("scope=iso-a&ticket=a");
    const b = raw("scope=iso-b&ticket=b");
    await until("both open", () => a.seen.opened && b.seen.opened);
    server.control({ scope: "iso-a", do: "drop" });
    await until("a's close", () => a.seen.closed !== null);
    await sleep(100);
    expect([a.seen.closed, b.seen.closed]).toEqual([1006, null]);
    b.socket.send(JSON.stringify({ type: "ping", t0: 1 }));
    await until("b's pong", () => b.seen.messages.length > 0);
    expect(b.seen.messages[0]).toMatchObject({ type: "pong", t0: 1 });
    b.socket.close();
  });

  it("a client frame the contract rejects is recorded, not passed on, and the socket stays up", async () => {
    const { socket, seen } = raw("scope=bad-frames&ticket=t");
    await until("open", () => seen.opened);
    socket.send(JSON.stringify({ type: "sub" })); // no dropId
    socket.send("not json");
    socket.send(JSON.stringify({ type: "ping", t0: 7 }));
    await until("the pong", () => seen.messages.length > 0);
    const { violations, received } = server.state("bad-frames");
    expect(violations).toHaveLength(2);
    expect(violations[1]).toBe("a frame that isn't JSON");
    expect(received).toEqual([{ type: "ping", t0: 7 }]);
    socket.close();
  });

  it("the control API takes JSON only, and refuses what it can't do", async () => {
    const post = (body: string, type = "application/json") =>
      fetch(`${server.controlUrl}/control`, {
        method: "POST",
        headers: { "Content-Type": type },
        body,
      });
    expect((await fetch(`${server.controlUrl}/health`)).status).toBe(200);
    // A web page could send this cross-site without a preflight; it does nothing.
    expect((await post('{"do":"drop"}', "text/plain")).status).toBe(415);
    expect((await post("{")).status).toBe(400);
    const refused = [
      { do: "play", script: "nope", dropId: DROP },
      { do: "play", script: "gap", dropId: "not-a-uuid" },
      { do: "push", messages: [{ type: "bid", dropId: DROP }] },
      { do: "refuse", ms: -1 },
      { scope: "a b", do: "drop" },
      { do: "explode" },
    ];
    for (const body of refused) expect((await post(JSON.stringify(body))).status).toBe(400);
    expect((await post(JSON.stringify({ scope: "ok", do: "silence" }))).status).toBe(200);
    expect((await fetch(`${server.controlUrl}/state?scope=a%20b`)).status).toBe(400);
    expect(await (await fetch(`${server.controlUrl}/state?scope=never-used`)).json()).toEqual({
      connections: [],
      received: [],
      subs: {},
      violations: [],
    });
  });
});
