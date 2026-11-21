// The fake live server (F05b): a real WebSocket server on this machine that the browser mock's tickets point at
// (LOCAL_LIVE_URL), replaying F05a's scripted sequences. Each scope (the ticket URL's `?scope=`, one per Playwright
// test) gets its own F05a in-memory fake (`createFakeLive`) behind its real sockets: the same pongs, scripts and
// network faults as the Vitest fake. A control API lets Playwright drive it. Test infrastructure only: nothing here is
// bundled, and the live build is checked for its URL (scripts/api-mode.mjs).
//
//   pnpm fake-live                     # 127.0.0.1:4175 — `pnpm dev` and Playwright's webServer start it
//   POST /control  {"scope":"t1","do":"play","script":"gap","dropId":"…"}   (JSON only)
//   GET  /state?scope=t1               connections, client frames, subs, contract violations
//   GET  /health
import { STATUS_CODES, createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import type { Duplex } from "node:stream";
import { WebSocketServer, type WebSocket } from "ws";
import { LOCAL_LIVE_PORT } from "../packages/api/src/mocks/live-url";
import {
  createFakeLive,
  disconnectScript,
  duplicateScript,
  gapScript,
  liveStory,
  silentScript,
  type FakeLive,
} from "../packages/live/src/testing/index";
import { createSchemaValidator } from "../packages/live/src/validate";
import type { ClientMessage, ServerMessage } from "../packages/live/src/ws-types";

export const SCRIPTS = {
  gap: gapScript,
  duplicate: duplicateScript,
  disconnect: disconnectScript,
  silent: silentScript,
} as const;
export type ScriptName = keyof typeof SCRIPTS;

/** The same rule as the browser mock's `drop.mocks.live` (packages/api/src/mocks/browser-support.ts). */
const SCOPE = /^[A-Za-z0-9_-]{1,64}$/;
export const DEFAULT_SCOPE = "default";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_BODY_BYTES = 1_000_000;

export type ControlRequest = { scope?: string } & (
  | {
      do: "play";
      script: ScriptName;
      dropId: string;
      /** The drop's start on the server's clock. Default: 2,200 s ago, so the story's snapshot reads "now". */
      startedAtMs?: number;
    }
  /** Contract-valid messages only (400 otherwise); `pushRaw` sends anything, to test the client's validator. */
  | { do: "push"; messages: ServerMessage[] }
  | { do: "pushRaw"; data: string }
  | { do: "drop" }
  | { do: "refuse"; ms: number }
  | { do: "hang"; ms: number }
  | { do: "silence" }
  /** Forget the scope: its sockets are cut and its scripts dropped. */
  | { do: "reset" }
);

export interface ScopeState {
  connections: {
    ticket: string | null;
    state: "connecting" | "open" | "closed" | "refused";
    /** Server clock (Date.now() on this machine) when it was made, and when it closed. */
    at: number;
    closedAt: number | null;
    /** When this server last sent the client a frame (null: none): the client's 3 s stale rule counts from it. */
    lastSentAt: number | null;
  }[];
  /** Every client frame the scope's fake accepted, oldest first. */
  received: ClientMessage[];
  subs: Record<string, number>;
  /** Client frames the contract rejects (not passed on). */
  violations: string[];
}

interface Scope {
  readonly fake: FakeLive;
  readonly violations: string[];
  readonly sockets: Set<WebSocket>;
  /** Per connection, in the fake's order (each upgrade makes exactly one): when a frame last went out on it. */
  readonly lastSentAt: (number | null)[];
}

export interface FakeLiveServer {
  /** `ws://<host>:<port>/v1/live`: give it to the mock API as `liveUrl` (plus `?scope=`). */
  readonly url: string;
  /** `http://<host>:<port>`: the control API. */
  readonly controlUrl: string;
  readonly port: number;
  control(request: ControlRequest): void;
  state(scope?: string): ScopeState;
  close(): Promise<void>;
}

class ControlError extends Error {}

export async function startFakeLiveServer({
  port = LOCAL_LIVE_PORT,
  host = "127.0.0.1",
}: { port?: number; host?: string } = {}): Promise<FakeLiveServer> {
  const scopes = new Map<string, Scope>();
  const checkClient = createSchemaValidator("ClientMessage");
  const checkServer = createSchemaValidator("ServerMessage");
  const wss = new WebSocketServer({ noServer: true });

  const scopeName = (raw: string | null | undefined) => {
    const name = raw ?? DEFAULT_SCOPE;
    if (!SCOPE.test(name)) throw new ControlError("scope must be 1–64 letters, digits, - or _");
    return name;
  };
  function scopeOf(name: string): Scope {
    let scope = scopes.get(name);
    if (!scope) {
      scope = { fake: createFakeLive(), violations: [], sockets: new Set(), lastSentAt: [] };
      scopes.set(name, scope);
    }
    return scope;
  }

  function control(request: ControlRequest) {
    const name = scopeName(request.scope);
    if (request.do === "reset") {
      const scope = scopes.get(name);
      scopes.delete(name);
      for (const socket of scope?.sockets ?? []) socket.terminate();
      return;
    }
    const { fake } = scopeOf(name);
    switch (request.do) {
      case "play": {
        const make = SCRIPTS[request.script];
        if (!make) throw new ControlError(`unknown script ${JSON.stringify(request.script)}`);
        if (typeof request.dropId !== "string" || !UUID.test(request.dropId)) {
          throw new ControlError("dropId must be a UUID (the contract's)");
        }
        const startedAtMs = request.startedAtMs ?? fake.serverNow() - 2_200_000;
        if (!Number.isFinite(startedAtMs)) throw new ControlError("startedAtMs must be a number");
        fake.play(make(liveStory({ dropId: request.dropId, startedAtMs })));
        return;
      }
      case "push": {
        if (!Array.isArray(request.messages)) throw new ControlError("messages must be an array");
        const invalid = request.messages.map(checkServer).filter((why) => why !== null);
        if (invalid.length > 0)
          throw new ControlError(`not contract messages: ${invalid.join("; ")}`);
        fake.push(...request.messages);
        return;
      }
      case "pushRaw":
        if (typeof request.data !== "string") throw new ControlError("data must be a string");
        fake.pushRaw(request.data);
        return;
      case "drop":
        fake.drop();
        return;
      case "refuse":
      case "hang":
        if (!Number.isFinite(request.ms) || request.ms < 0) {
          throw new ControlError("ms must be a number ≥ 0");
        }
        fake[request.do](request.ms);
        return;
      case "silence":
        fake.silence();
        return;
      default:
        throw new ControlError(
          `unknown operation ${JSON.stringify((request as { do?: unknown }).do)}`,
        );
    }
  }

  function state(raw?: string): ScopeState {
    const scope = scopes.get(scopeName(raw));
    if (!scope) return { connections: [], received: [], subs: {}, violations: [] };
    const subs: Record<string, number> = {};
    for (const message of scope.fake.received) {
      if (message.type === "sub") subs[message.dropId] = (subs[message.dropId] ?? 0) + 1;
    }
    return {
      connections: scope.fake.connections.map(({ ticket, state, at, closedAt }, i) => ({
        ticket,
        state,
        at,
        closedAt,
        lastSentAt: scope.lastSentAt[i] ?? null,
      })),
      received: [...scope.fake.received],
      subs,
      violations: [...scope.violations],
    };
  }

  /** Fail the handshake with an HTTP status: the client sees a socket that never opened. */
  function refuse(socket: Duplex, status: number) {
    if (socket.destroyed) return;
    socket.end(
      `HTTP/1.1 ${status} ${STATUS_CODES[status]}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`,
    );
  }

  /**
   * One real socket, bridged to a socket of the scope's in-memory fake. The fake decides first: it opens (the
   * handshake completes), refuses (the handshake fails with 503) or hangs (no answer until the client gives up).
   */
  function onUpgrade(request: IncomingMessage, socket: Duplex, head: Buffer) {
    const url = new URL(request.url ?? "/", `http://${host}`);
    if (url.pathname !== "/v1/live") return refuse(socket, 404);
    let scope: Scope;
    try {
      scope = scopeOf(scopeName(url.searchParams.get("scope")));
    } catch {
      return refuse(socket, 400);
    }
    const peer = new scope.fake.WebSocket(url.toString());
    const index = scope.lastSentAt.push(null) - 1;
    let settled = false;
    let client: WebSocket | null = null;
    // A hung handshake the client gave up on.
    socket.once("close", () => {
      if (!settled) peer.close(1006);
    });
    peer.onopen = () => {
      settled = true;
      if (socket.destroyed) return peer.close(1006);
      wss.handleUpgrade(request, socket, head, (ws) => {
        client = ws;
        scope.sockets.add(ws);
        peer.onmessage = (event) => {
          if (ws.readyState !== ws.OPEN) return;
          ws.send(String(event.data));
          scope.lastSentAt[index] = Date.now();
        };
        ws.on("message", (data) => {
          const text = String(data);
          let why: string | null;
          try {
            why = checkClient(JSON.parse(text));
          } catch {
            why = "a frame that isn't JSON";
          }
          if (why !== null) {
            scope.violations.push(why);
            return;
          }
          try {
            peer.send(text);
          } catch {
            // The fake closed it meanwhile; its close reaches the client next.
          }
        });
        ws.on("close", (code) => {
          scope.sockets.delete(ws);
          peer.close(code === 1005 ? 1000 : code);
        });
      });
    };
    peer.onclose = () => {
      if (!settled) {
        settled = true;
        return refuse(socket, 503);
      }
      // The server dropped it (a lost connection): cut the TCP socket, so the client sees 1006.
      client?.terminate();
    };
  }

  async function onRequest(request: IncomingMessage, response: ServerResponse) {
    const url = new URL(request.url ?? "/", `http://${host}`);
    const reply = (status: number, body: unknown) => {
      response.writeHead(status, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      response.end(JSON.stringify(body));
    };
    try {
      if (request.method === "GET" && url.pathname === "/health") return reply(200, { ok: true });
      if (request.method === "GET" && url.pathname === "/state") {
        return reply(200, state(url.searchParams.get("scope") ?? undefined));
      }
      if (request.method === "POST" && url.pathname === "/control") {
        // JSON only: a web page can't send it cross-site without a CORS preflight, which this server never answers.
        if (!/^application\/json\b/.test(request.headers["content-type"] ?? "")) {
          return reply(415, { error: "Content-Type must be application/json" });
        }
        let size = 0;
        const chunks: Buffer[] = [];
        for await (const chunk of request) {
          size += (chunk as Buffer).length;
          if (size > MAX_BODY_BYTES) return reply(413, { error: "too large" });
          chunks.push(chunk as Buffer);
        }
        let body: unknown;
        try {
          body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        } catch {
          return reply(400, { error: "the body isn't JSON" });
        }
        if (typeof body !== "object" || body === null)
          return reply(400, { error: "expected an object" });
        control(body as ControlRequest);
        return reply(200, { ok: true });
      }
      return reply(404, { error: "not found" });
    } catch (error) {
      if (error instanceof ControlError) return reply(400, { error: error.message });
      throw error;
    }
  }

  const server = createServer((request, response) => {
    onRequest(request, response).catch((error: unknown) => {
      console.error("[fake-live] control failed:", error);
      if (!response.headersSent) response.writeHead(500).end();
    });
  });
  server.on("upgrade", onUpgrade);
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, () => {
      server.off("error", reject);
      resolve();
    });
  });
  const bound = (server.address() as AddressInfo).port;

  return {
    url: `ws://${host}:${bound}/v1/live`,
    controlUrl: `http://${host}:${bound}`,
    port: bound,
    control,
    state,
    close: () =>
      new Promise<void>((resolve) => {
        for (const scope of scopes.values()) for (const socket of scope.sockets) socket.terminate();
        scopes.clear();
        wss.close();
        server.closeAllConnections();
        server.close(() => resolve());
      }),
  };
}

// `pnpm fake-live` (jiti e2e/fake-live-server.ts --listen): on LOCAL_LIVE_PORT until stopped.
if (process.argv.includes("--listen")) {
  startFakeLiveServer().then(
    (server) => {
      console.log(`[fake-live] ${server.url} (control ${server.controlUrl})`);
      const stop = () => void server.close().then(() => process.exit(0));
      process.once("SIGINT", stop);
      process.once("SIGTERM", stop);
    },
    (error: NodeJS.ErrnoException) => {
      console.error(
        error.code === "EADDRINUSE"
          ? `[fake-live] port ${LOCAL_LIVE_PORT} is taken (is another fake live server running?)`
          : `[fake-live] didn't start: ${error.message}`,
      );
      process.exit(1);
    },
  );
}
