// The fake live server (F05b): a real WebSocket server on this machine that the browser mock's tickets point at
// (LOCAL_LIVE_URL), replaying F05a's scripted sequences. Each scope (the ticket URL's `?scope=`, one per Playwright
// test) gets its own F05a in-memory fake (`createFakeLive`) behind its real sockets: the same pongs, scripts and
// network faults as the Vitest fake. A control API lets Playwright drive it. Test infrastructure only: nothing here is
// bundled, and the live build is checked for its URL (scripts/api-mode.mjs).
//
//   pnpm fake-live                     # 127.0.0.1:<this checkout's fakeLive port> (4175 in the main checkout,
//                                      # scripts/ports.mjs) — `pnpm dev` and Playwright's webServer start it
//   POST /control  {"scope":"t1","do":"play","script":"gap","dropId":"…"}   (JSON only; CORS for this machine's pages)
//   GET  /state?scope=t1               connections, client frames, subs, contract violations
//   GET  /health                       200
//   GET  /health/<code>                200 when `code` is the fingerprint this server started from, else 409 (F31b)
import { STATUS_CODES, createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import type { Duplex } from "node:stream";
import { WebSocketServer, type WebSocket } from "ws";
import { portsFor } from "../scripts/ports.mjs";
import { fakeLiveCode } from "./fake-live-code";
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
import type { DropMessage } from "../packages/live/src/drop-state";
import type {
  Error as ChannelError,
  ClientMessage,
  ServerMessage,
} from "../packages/live/src/ws-types";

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
const LOCAL_NAMES = new Set(["127.0.0.1", "localhost", "[::1]"]);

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
  /**
   * Every `sub` of the drop is answered with these contract-valid messages (a snapshot, a `you`…), until the next
   * `play` or `reply` for it: how a screen test sets its room up (F06a).
   */
  | { do: "reply"; dropId: string; messages: (DropMessage | ChannelError)[] }
  | { do: "pushRaw"; data: string }
  /** Close every socket: cut (the client sees 1006), or closed by the server with an application `code` (4409). */
  | { do: "drop"; code?: number }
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
    /** Frames sent on it other than pongs: a test waits for a script's last one before asserting. */
    messagesSent: number;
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
  readonly messagesSent: number[];
  /** Raw sockets still in the handshake (a hang): cut on reset and close. */
  readonly pending: Set<Duplex>;
}

export interface FakeLiveServer {
  /** `ws://<host>:<port>/v1/live`: give it to the mock API as `liveUrl` (plus `?scope=`). */
  readonly url: string;
  /** `http://<host>:<port>`: the control API. */
  readonly controlUrl: string;
  readonly port: number;
  /** The fingerprint of the code it started from (`fakeLiveCode()`): `/health/<code>` answers 409 to any other. */
  readonly code: string;
  control(request: ControlRequest): void;
  state(scope?: string): ScopeState;
  close(): Promise<void>;
}

class ControlError extends Error {}

export async function startFakeLiveServer({
  port = portsFor().fakeLive,
  host = "127.0.0.1",
  code = fakeLiveCode(),
}: { port?: number; host?: string; code?: string } = {}): Promise<FakeLiveServer> {
  const scopes = new Map<string, Scope>();
  const checkClient = createSchemaValidator("ClientMessage");
  const checkServer = createSchemaValidator("ServerMessage");
  // 64 KiB per frame (review SEC3): a client frame is a `sub` or a `ping`; anything bigger closes the socket (1009).
  const wss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 });
  let bound = port;
  /** A Host this server answers to: this machine on its port, never a rebound name (review SEC1). */
  const hostOk = (header: string | undefined) => {
    try {
      const url = new URL(`http://${header ?? ""}`);
      return LOCAL_NAMES.has(url.hostname) && Number(url.port || 80) === bound;
    } catch {
      return false;
    }
  };
  /** No Origin (Node, tools) or a page on this machine: a site elsewhere can't open a socket here (no CORS for ws). */
  const originOk = (header: string | undefined) => {
    if (header === undefined) return true;
    try {
      const url = new URL(header);
      return /^https?:$/.test(url.protocol) && LOCAL_NAMES.has(url.hostname);
    } catch {
      return false;
    }
  };

  const scopeName = (raw: string | null | undefined) => {
    const name = raw ?? DEFAULT_SCOPE;
    if (!SCOPE.test(name)) throw new ControlError("scope must be 1–64 letters, digits, - or _");
    return name;
  };
  function scopeOf(name: string): Scope {
    let scope = scopes.get(name);
    if (!scope) {
      scope = {
        fake: createFakeLive(),
        violations: [],
        sockets: new Set(),
        lastSentAt: [],
        messagesSent: [],
        pending: new Set(),
      };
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
      for (const socket of scope?.pending ?? []) socket.destroy();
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
      case "reply": {
        if (typeof request.dropId !== "string" || !UUID.test(request.dropId)) {
          throw new ControlError("dropId must be a UUID (the contract's)");
        }
        if (!Array.isArray(request.messages)) throw new ControlError("messages must be an array");
        const invalid = request.messages.map(checkServer).filter((why) => why !== null);
        if (invalid.length > 0)
          throw new ControlError(`not contract messages: ${invalid.join("; ")}`);
        if (request.messages.some((m) => m.type === "pong" || m.dropId !== request.dropId)) {
          throw new ControlError("a reply holds the drop's own messages only");
        }
        const messages = request.messages;
        fake.play({ name: "reply", dropId: request.dropId, subReplies: [{ messages }], steps: [] });
        return;
      }
      case "pushRaw":
        if (typeof request.data !== "string") throw new ControlError("data must be a string");
        fake.pushRaw(request.data);
        return;
      case "drop":
        if (
          request.code !== undefined &&
          !(Number.isInteger(request.code) && request.code >= 3000 && request.code <= 4999)
        ) {
          // Only application codes reach the client as sent (ws refuses most 1xxx ones): anything else would quietly
          // become a 1006 cut (review C2/Q5). Omit `code` for a cut.
          throw new ControlError("code must be an application close code (3000–4999)");
        }
        fake.drop(request.code);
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
        messagesSent: scope.messagesSent[i] ?? 0,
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
    // Node's server leaves an upgrading socket to us: a reset during the handshake must never reach the process.
    socket.on("error", () => socket.destroy());
    if (!hostOk(request.headers.host) || !originOk(request.headers.origin))
      return refuse(socket, 403);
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
    scope.messagesSent.push(0);
    let client: WebSocket | null = null;
    scope.pending.add(socket);
    // The client gave up on a hung handshake (its open timeout), half-closed it, or it was reset: the connection is
    // gone. (Also when ws itself drops a bad handshake without calling back.)
    socket.once("end", () => {
      if (client === null) socket.destroy();
    });
    socket.once("close", () => {
      scope.pending.delete(socket);
      if (client === null) peer.close(1006);
    });
    peer.onopen = () => {
      if (socket.destroyed) return peer.close(1006);
      wss.handleUpgrade(request, socket, head, (ws) => {
        client = ws;
        scope.pending.delete(socket);
        scope.sockets.add(ws);
        // ws closes the socket itself on a protocol error (a frame over maxPayload: 1009); just don't let it throw.
        ws.on("error", () => {});
        peer.onmessage = (event) => {
          if (ws.readyState !== ws.OPEN) return;
          const text = String(event.data);
          ws.send(text);
          scope.lastSentAt[index] = Date.now();
          if (!text.startsWith('{"type":"pong"')) scope.messagesSent[index]! += 1;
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
    peer.onclose = (event) => {
      // Refused before it opened (or the client is gone already: then this does nothing).
      if (client === null) return refuse(socket, 503);
      // The server closed it with an application code (4409, 4401): a close carrying that code. Others are a cut.
      if (event.code !== 1006 && event.code >= 3000) return client.close(event.code);
      // The server dropped it (a lost connection): cut the TCP socket, so the client sees 1006.
      client.terminate();
    };
  }

  async function onRequest(request: IncomingMessage, response: ServerResponse) {
    const url = new URL(request.url ?? "/", `http://${host}`);
    const reply = (status: number, body: unknown, headers: Record<string, string> = {}) => {
      response.writeHead(status, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
        ...headers,
      });
      response.end(JSON.stringify(body));
    };
    try {
      // DNS rebinding: a page on another name that resolves here sends its own Host (review SEC1).
      if (!hostOk(request.headers.host)) return reply(403, { error: "this machine only" });
      if (request.method === "GET" && url.pathname === "/health")
        return reply(200, { ok: true, code });
      // Playwright asks with its checkout's fingerprint in the path: a server started from other code is stale, never
      // reused — 409 here, and 404 from a server older than this check (both count as not there for Playwright).
      if (request.method === "GET" && url.pathname.startsWith("/health/")) {
        const asked = url.pathname.slice("/health/".length);
        return asked === code
          ? reply(200, { ok: true, code })
          : reply(409, { ok: false, stale: true, code });
      }
      if (request.method === "GET" && url.pathname === "/state") {
        return reply(200, state(url.searchParams.get("scope") ?? undefined));
      }
      if (
        url.pathname === "/control" &&
        (request.method === "POST" || request.method === "OPTIONS")
      ) {
        // A page on this machine may drive it (F06e: the live room's demo panel in `pnpm dev`, on another port, so
        // cross-origin): its preflight is answered and its POST may be read. A page elsewhere is refused; tools send
        // no Origin and get no CORS headers.
        const origin = request.headers.origin;
        if (!originOk(origin)) return reply(403, { error: "this machine's pages only" });
        const cors: Record<string, string> =
          origin === undefined ? {} : { "Access-Control-Allow-Origin": origin, Vary: "Origin" };
        if (request.method === "OPTIONS") {
          response.writeHead(204, {
            ...cors,
            "Access-Control-Allow-Methods": "POST",
            "Access-Control-Allow-Headers": "Content-Type",
            "Access-Control-Max-Age": "600",
          });
          return response.end();
        }
        // JSON only: a web page can't send it without a CORS preflight, which only this machine's pages pass.
        if (!/^application\/json\b/.test(request.headers["content-type"] ?? "")) {
          return reply(415, { error: "Content-Type must be application/json" }, cors);
        }
        let size = 0;
        const chunks: Buffer[] = [];
        for await (const chunk of request) {
          size += (chunk as Buffer).length;
          if (size > MAX_BODY_BYTES) return reply(413, { error: "too large" }, cors);
          chunks.push(chunk as Buffer);
        }
        let body: unknown;
        try {
          body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        } catch {
          return reply(400, { error: "the body isn't JSON" }, cors);
        }
        if (typeof body !== "object" || body === null)
          return reply(400, { error: "expected an object" }, cors);
        try {
          control(body as ControlRequest);
        } catch (error) {
          if (error instanceof ControlError) return reply(400, { error: error.message }, cors);
          throw error;
        }
        return reply(200, { ok: true }, cors);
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
  bound = (server.address() as AddressInfo).port;

  return {
    url: `ws://${host}:${bound}/v1/live`,
    controlUrl: `http://${host}:${bound}`,
    port: bound,
    code,
    control,
    state,
    close: () =>
      new Promise<void>((resolve) => {
        for (const scope of scopes.values()) {
          for (const socket of scope.sockets) socket.terminate();
          for (const socket of scope.pending) socket.destroy();
        }
        scopes.clear();
        wss.close();
        server.closeAllConnections();
        server.close(() => resolve());
      }),
  };
}

// `pnpm fake-live` (jiti e2e/fake-live-server.ts --listen): on this checkout's port (scripts/ports.mjs, F20a) until
// stopped. If another fake live server holds the port (Playwright's, or a second `pnpm dev`), it serves; this one takes
// over when it stops — exiting instead would make Turbo stop `pnpm dev`'s apps.
if (process.argv.includes("--listen")) {
  const port = portsFor().fakeLive;
  let running: FakeLiveServer | null = null;
  let waiting = false;
  const listen = () =>
    startFakeLiveServer({ port }).then(
      (server) => {
        running = server;
        console.log(`[fake-live] ${server.url} (control ${server.controlUrl})`);
      },
      (error: NodeJS.ErrnoException) => {
        if (error.code !== "EADDRINUSE") {
          console.error(`[fake-live] didn't start: ${error.message}`);
          process.exit(1);
        }
        if (!waiting) void sayWhoHolds();
        waiting = true;
        setTimeout(listen, 2000);
      },
    );
  /**
   * The port's holder: the same code (it serves), or a stale one Playwright won't reuse — said on stderr. Started by
   * Playwright (`FAKE_LIVE_STRICT=1`), a stale holder ends this one at once, so the run fails fast with the cause instead
   * of waiting out the webServer timeout (the PM); `pnpm dev`'s waits and takes over when the holder stops.
   */
  const sayWhoHolds = async () => {
    const code = fakeLiveCode();
    const status = await fetch(`http://127.0.0.1:${port}/health/${code}`).then(
      (response) => response.status,
      () => 0,
    );
    if (status === 409 || status === 404) {
      console.error(
        `[fake-live] port ${port} is held by a fake live server started from older code (a long-running \`pnpm dev\`?): ` +
          "restart pnpm dev. Playwright won't reuse it.",
      );
      if (process.env.FAKE_LIVE_STRICT === "1") process.exit(1);
      console.error("[fake-live] this one takes over when it stops.");
    } else {
      console.log(
        `[fake-live] port ${port} is taken by another fake live server; this one takes over when it stops`,
      );
    }
  };
  const stop = () => {
    if (!running) process.exit(0);
    void running.close().then(() => process.exit(0));
  };
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
  void listen();
}
