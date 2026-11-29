// AC 1 (F05b): F05a's live client in Node on the real fake live server — real sockets and real time, the contract's
// validator on every server message (client side) and every client frame (server side). Tickets come from the shared
// mock's own handler (`MockApi.fetch`, nothing intercepted), pointing at the server in this test's scope.
import { once } from "node:events";
import { request as httpRequest } from "node:http";
import { connect as tcpConnect, type Socket } from "node:net";
import { WebSocket as WsClient } from "ws";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createApiClient } from "../packages/api/src/client";
import { MOCK_BASE_URL } from "../packages/api/src/constants";
import { createMockApi } from "../packages/api/src/mocks/index";
import { createLiveClient, type LiveClient } from "../packages/live/src/client";
import { liveStory } from "../packages/live/src/testing/index";
import { createSchemaValidator } from "../packages/live/src/validate";
import type { LiveDrop } from "../packages/live/src/view";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { fakeLiveCode, fakeLiveSources } from "./fake-live-code";
import { startFakeLiveServer, type FakeLiveServer } from "./fake-live-server";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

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
    // 0.13.0 (B21): a ticket needs a session.
    api: createApiClient({
      baseUrl: MOCK_BASE_URL,
      getToken: () => "mock-access-1",
      fetch: mock.fetch,
    }),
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

describe("F06a — reply: every sub of a drop gets the test's messages", () => {
  it("answers the first sub and a resubscribe with the same snapshot and you", async () => {
    const { scope, client, state } = connect();
    const story = liveStory({ dropId: DROP, startedAtMs: Date.now() - 2_200_000 });
    server.control({
      scope,
      do: "reply",
      dropId: DROP,
      messages: [story.snapshot(3412, 2200), story.you(3412, 2200, { isLeader: true })],
    });
    const drop = follow(client);
    await until("the reply's you", () => drop.view.you?.seq === 3412);
    expect(drop.view.snapshot).toMatchObject({ seq: 3412, leaderHandle: "Selam_42" });
    expect(drop.view.you).toMatchObject({ isLeader: true });
    expect(state().subs).toEqual({ [DROP]: 1 });
    expect(state().violations).toEqual([]);
  });
});

// F23a AC 2 (0.13.0, B21): the server holds no registrations; what a non-player gets is what the test set. It checks
// the 0.13 messages against the schema and passes them on.
describe("F23a — the lobby and lifecycle-only subs on the fake live server", () => {
  it("a lobby answers the sub and a lobby.tick reaches the client; both pass the schema", async () => {
    const { scope, client, state } = connect();
    const story = liveStory({ dropId: DROP, startedAtMs: Date.now() - 2_200_000 });
    server.control({ scope, do: "reply", dropId: DROP, messages: [story.lobby(3412, 2200)] });
    const drop = follow(client);
    await until("the lobby", () => drop.view.mode === "lobby");
    expect(drop.view.snapshot).toBeNull();
    server.control({
      scope,
      do: "push",
      messages: [story.lobbyTick(3413, 2201, { registeredCount: 1290 })],
    });
    await until("the tick", () => drop.view.lobby?.registeredCount === 1290);
    expect(state().violations).toEqual([]);
  });

  it("a lifecycle-only sub gets nothing back, and its socket stays (no snapshot wait)", async () => {
    const { client, state } = connect();
    client.subscribe(DROP, () => {}, { lifecycleOnly: true });
    await until("the sub", () => state().subs[DROP] === 1);
    await sleep(6000);
    expect(state().subs).toEqual({ [DROP]: 1 });
    expect(state().connections).toHaveLength(1);
    expect(state().violations).toEqual([]);
  }, 10_000);
});

describe("AC 1 — the F05a client on the real fake live server", () => {
  it("the gap script sends one resubscribe and ends on the fresh snapshot plus bid 3417", async () => {
    const { scope, client, state } = connect();
    server.control({ scope, do: "play", script: "gap", dropId: DROP });
    const drop = follow(client);
    await until("bid 3417 and its you", () => drop.view.you?.seq === 3417);
    // The script's 12 messages on this socket (pongs aside), its last one 3417 again: assert after it, not before.
    await until("the script's last frame", () => state().connections[0]?.messagesSent === 12);
    await sleep(50);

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
      // Back to live only on the new socket's snapshot: never live again on the old data in between (review L4).
      // By order, not time: on this machine the new socket's pong and snapshot land in the same millisecond.
      const from = drop.views.indexOf(stale);
      const fresh = drop.views.findIndex(({ view }) => view.snapshot?.seq === 3420);
      const between = drop.views.slice(from, fresh);
      expect(between.map(({ view }) => view.connection).filter((c) => c === "live")).toEqual([]);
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
      { do: "reply", dropId: DROP, messages: [{ type: "snapshot", dropId: DROP }] },
      { do: "reply", dropId: "not-a-uuid", messages: [] },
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

  it("only this machine's pages and tools may use it: another Origin or Host is refused (review SEC1)", async () => {
    /** Open with these headers (Node's own WebSocket can't set them): resolves to "open" or the refusal's status. */
    const attempt = (headers: Record<string, string>) =>
      new Promise<string>((resolve) => {
        const socket = new WsClient(`${server.url}?scope=origin&ticket=t`, { headers });
        socket.on("open", () => {
          socket.close();
          resolve("open");
        });
        socket.on("unexpected-response", (_request, response) =>
          resolve(String(response.statusCode)),
        );
        socket.on("error", () => {});
      });
    // A cross-site page can open a WebSocket to 127.0.0.1 (no CORS for sockets): its Origin gives it away.
    expect(await attempt({ Origin: "https://evil.example" })).toBe("403");
    // DNS rebinding: a page on attacker.example that resolves to 127.0.0.1 sends its own Host.
    expect(await attempt({ Host: `attacker.example:${server.port}` })).toBe("403");
    // The app's own pages (the static build, next dev), on any checkout's ports (F20a), and tools without an Origin
    // are fine.
    expect(await attempt({ Origin: "http://127.0.0.1:4173" })).toBe("open");
    expect(await attempt({ Origin: "http://localhost:3000" })).toBe("open");
    expect(await attempt({ Origin: "http://localhost:29842" })).toBe("open");
    expect(await attempt({})).toBe("open");

    const status = (host: string) =>
      new Promise<number>((resolve, reject) => {
        const call = httpRequest(
          { host: "127.0.0.1", port: server.port, path: "/state?scope=x", headers: { Host: host } },
          (response) => {
            response.resume();
            resolve(response.statusCode ?? 0);
          },
        );
        call.on("error", reject);
        call.end();
      });
    expect(await status(`attacker.example:${server.port}`)).toBe(403);
    expect(await status(`127.0.0.1:${server.port}`)).toBe(200);
    expect(await status(`localhost:${server.port}`)).toBe(200);
  });

  it("a page on this machine may use /control (CORS, F06e's demo panel); a page elsewhere may not", async () => {
    /** One raw request (Node sends any Origin): its status and the CORS headers it got back. */
    const call = (method: string, headers: Record<string, string>, body?: string) =>
      new Promise<{ status: number; headers: Record<string, unknown> }>((resolve, reject) => {
        const request = httpRequest(
          { host: "127.0.0.1", port: server.port, path: "/control", method, headers },
          (response) => {
            response.resume();
            resolve({ status: response.statusCode ?? 0, headers: response.headers });
          },
        );
        request.on("error", reject);
        request.end(body);
      });
    const preflight = (origin: string) =>
      call("OPTIONS", {
        Origin: origin,
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "content-type",
      });
    const post = (headers: Record<string, string>) =>
      call(
        "POST",
        { "Content-Type": "application/json", ...headers },
        JSON.stringify({ scope: "cors", do: "silence" }),
      );

    for (const origin of [
      "http://localhost:3000",
      "http://127.0.0.1:4173",
      "http://[::1]:3000",
      "http://127.0.0.1:29840", // a worktree's static server (F20a)
    ]) {
      const ok = await preflight(origin);
      expect(ok.status, origin).toBe(204);
      expect(ok.headers).toMatchObject({
        "access-control-allow-origin": origin,
        "access-control-allow-methods": "POST",
        "access-control-allow-headers": "Content-Type",
        vary: "Origin",
      });
      const posted = await post({ Origin: origin });
      expect(posted.status).toBe(200);
      expect(posted.headers["access-control-allow-origin"]).toBe(origin);
    }
    for (const origin of ["https://evil.example", "http://localhost.evil.example", "null"]) {
      const refused = await preflight(origin);
      expect(refused.status, origin).toBe(403);
      expect(refused.headers["access-control-allow-origin"]).toBeUndefined();
      expect((await post({ Origin: origin })).status).toBe(403);
    }
    // Tools without an Origin (the CLI, Playwright's request) as before, and no CORS headers for them.
    const tool = await post({});
    expect(tool.status).toBe(200);
    expect(tool.headers["access-control-allow-origin"]).toBeUndefined();
    // DNS rebinding still loses first, whatever the Origin says.
    expect(
      (
        await call("OPTIONS", {
          Host: `attacker.example:${server.port}`,
          Origin: "http://localhost:3000",
        })
      ).status,
    ).toBe(403);
  });

  it("a hung handshake the client gives up on, half-closes or resets is closed, never fatal; close() still resolves (review Q1)", async () => {
    const local = await startFakeLiveServer({ port: 0 });
    local.control({ scope: "hang", do: "hang", ms: 60_000 });
    const upgrade = async () => {
      const socket: Socket = tcpConnect(local.port, "127.0.0.1");
      await once(socket, "connect");
      socket.write(
        `GET /v1/live?scope=hang&ticket=raw HTTP/1.1\r\nHost: 127.0.0.1:${local.port}\r\nUpgrade: websocket\r\n` +
          "Connection: Upgrade\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\nSec-WebSocket-Version: 13\r\n\r\n",
      );
      socket.on("error", () => {});
      return socket;
    };
    // The live client's open timeout: it closes a socket that never opened.
    const gaveUp = new WebSocket(`${local.url}?scope=hang&ticket=a`);
    gaveUp.onerror = () => {};
    const halfClosed = await upgrade();
    const reset = await upgrade();
    await sleep(100);
    expect(local.state("hang").connections.map((c) => c.state)).toEqual([
      "connecting",
      "connecting",
      "connecting",
    ]);
    gaveUp.close();
    halfClosed.end(); // FIN
    reset.resetAndDestroy(); // RST: must not crash the server
    await until("all three closed", () =>
      local.state("hang").connections.every((c) => c.state === "closed"),
    );
    // A hung handshake left behind doesn't keep close() waiting either.
    const left = await upgrade();
    await sleep(50);
    await local.close();
    left.destroy();
  });

  it("a frame over 64 KiB closes the socket (review SEC3)", async () => {
    const { socket, seen } = raw("scope=big&ticket=t");
    await until("open", () => seen.opened);
    socket.send("x".repeat(65 * 1024));
    await until("the close", () => seen.closed !== null);
    expect(seen.closed).toBe(1009);
  });
});

describe("F31b — a stale fake live server is never reused (main's live-socket regression, 29 Nov 2026)", () => {
  const health = (port: number, code?: string) =>
    fetch(`http://127.0.0.1:${port}/health${code === undefined ? "" : `/${code}`}`).then(
      async (response) => [response.status, await response.json()] as const,
    );

  it("/health answers 200 to its own code (and to none), 409 to another: Playwright reuses only a server of this code", async () => {
    expect(server.code).toBe(fakeLiveCode());
    expect(await health(server.port, server.code)).toEqual([200, { ok: true, code: server.code }]);
    expect(await health(server.port)).toEqual([200, { ok: true, code: server.code }]);
    // A server started before a contract sync: its fingerprint isn't this checkout's.
    const stale = await startFakeLiveServer({ port: 0, code: "0123456789abcdef" });
    try {
      const [status, body] = await health(stale.port, fakeLiveCode());
      expect(status).toBe(409); // not 2xx, 3xx or 400–403: Playwright counts it as not there
      expect(body).toEqual({ ok: false, stale: true, code: "0123456789abcdef" });
    } finally {
      await stale.close();
    }
  });

  it("the fingerprint follows the code: the WS contract, the live package, core-ts, the ports script and the server itself; never a test file", () => {
    const sources = fakeLiveSources();
    expect(sources).toContain("contracts/ws-events.schema.json");
    expect(sources).toContain("e2e/fake-live-server.ts");
    expect(sources).toContain("packages/live/src/testing/scripts.ts");
    expect(sources).toContain("packages/core-ts/src/clock.ts");
    expect(sources).toContain("scripts/ports.mjs");
    expect(sources.some((path) => path.endsWith(".test.ts"))).toBe(false);
    const read = (changed?: string) => (path: string) =>
      path === changed ? "changed" : readFileSync(join(ROOT, path), "utf8");
    const now = fakeLiveCode(ROOT, read());
    expect(fakeLiveCode(ROOT, read())).toBe(now);
    for (const path of [
      "contracts/ws-events.schema.json",
      "packages/live/src/testing/samples.ts",
      "packages/core-ts/src/clock.ts",
    ]) {
      expect([path, fakeLiveCode(ROOT, read(path))]).not.toEqual([path, now]);
    }
  });
});
