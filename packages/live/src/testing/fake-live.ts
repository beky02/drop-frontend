// An in-memory live server for Vitest: hand `fake.WebSocket` to createLiveClient and drive it with fake timers.
// Frames travel on timers (one-way latency, order kept per direction like TCP), `ping` is answered from the server's
// clock (`Date.now() + serverOffsetMs`), and scripted sequences (scripts.ts) or `push` decide the rest. Every
// connection's `ticket` query param is recorded, so a test can check each attempt used a new one. Test code only.
import type { DropMessage } from "../drop-state";
import type { MessageValidator } from "../client";
import type { LiveSocket, LiveSocketConstructor } from "../socket";
import type { ClientMessage, ServerMessage } from "../ws-types";
import type { LiveScript, ScriptStep } from "./scripts";

/** Where the fake listens; give it to the mock API as `liveUrl` so tickets point here. */
export const FAKE_LIVE_URL = "wss://live.fake.test/v1/live";

export interface FakeLiveOptions {
  /** The server's clock minus the client's (`Date.now()`), ms. Default 0. */
  serverOffsetMs?: number;
  /** One-way delay of each frame, ms (default 0: the next timer turn). */
  latencyMs?: (direction: "up" | "down") => number;
  /**
   * Check every frame the client sends (`createSchemaValidator("ClientMessage")`): an invalid one throws, which fails
   * the test.
   */
  validateClient?: MessageValidator;
}

export interface FakeConnection {
  /** `Date.now()` when the client opened it. */
  readonly at: number;
  /** `Date.now()` when the client saw it close (null while open). */
  readonly closedAt: number | null;
  readonly url: string;
  readonly ticket: string | null;
  readonly state: "connecting" | "open" | "closed" | "refused";
}

export interface FakeLive {
  readonly WebSocket: LiveSocketConstructor;
  /** Every client frame that reached the server, oldest first. */
  readonly received: readonly ClientMessage[];
  readonly connections: readonly FakeConnection[];
  /** How many `sub`s for a drop reached the server. */
  subs(dropId: string): number;
  /** The server's clock now. */
  serverNow(): number;
  /** Answer `sub`s with the script's replies and run its steps after the first one. */
  play(script: LiveScript): void;
  /** Send to every open socket subscribed to the message's drop (a `pong`: to every open socket). */
  push(...messages: ServerMessage[]): void;
  /** Send a raw text frame to every open socket. */
  pushRaw(data: string): void;
  /** Close every socket: a lost connection (1006), or the server's close `code` (4409, 1013…) with its `reason`. */
  drop(code?: number, reason?: string): void;
  refuse(ms: number): void;
  /** New connections hang in CONNECTING for `ms` (a stalled handshake): they never open or close by themselves. */
  hang(ms: number): void;
  silence(): void;
}

class Connection implements FakeConnection {
  readonly at = Date.now();
  closedAt: number | null = null;
  state: FakeConnection["state"] = "connecting";
  silent = false;
  /** The client called close(): frames it sent before still arrive, nothing new goes out. */
  closing = false;
  readonly subs = new Set<string>();
  upAt = 0;
  downAt = 0;
  constructor(
    readonly url: string,
    readonly ticket: string | null,
    readonly socket: FakeSocket,
  ) {}
}

type Handler<E> = ((this: WebSocket, event: E) => unknown) | null;

class FakeSocket implements LiveSocket {
  readyState: 0 | 1 | 2 | 3 = 0;
  onopen: Handler<Event> = null;
  onmessage: Handler<MessageEvent> = null;
  onclose: Handler<CloseEvent> = null;
  onerror: Handler<Event> = null;
  constructor(
    private readonly server: {
      send(socket: FakeSocket, data: string): void;
      close(socket: FakeSocket, code: number): void;
    },
  ) {}
  send(data: string): void {
    if (this.readyState !== 1) throw new Error("InvalidStateError: the socket isn't open");
    this.server.send(this, data);
  }
  close(code = 1000): void {
    if (this.readyState >= 2) return;
    this.readyState = 2;
    this.server.close(this, code);
  }
  emit(name: "open" | "error" | "message" | "close", event: object) {
    const handler = this[`on${name}`] as ((event: object) => void) | null;
    handler?.call(this, event);
  }
}

export function createFakeLive({
  serverOffsetMs = 0,
  latencyMs = () => 0,
  validateClient,
}: FakeLiveOptions = {}): FakeLive {
  const received: ClientMessage[] = [];
  const connections: Connection[] = [];
  const subCounts = new Map<string, number>();
  const scripts = new Map<string, { script: LiveScript; replies: number }>();
  let refuseUntil = -Infinity;
  let hangUntil = -Infinity;

  const later = (ms: number, run: () => void) => setTimeout(run, Math.max(0, ms));
  const connectionOf = (socket: FakeSocket) => connections.find((c) => c.socket === socket)!;

  function deliver(connection: Connection, data: string) {
    if (connection.state !== "open" || connection.silent || connection.closing) return;
    const at = Math.max(Date.now() + latencyMs("down"), connection.downAt);
    connection.downAt = at;
    later(at - Date.now(), () => {
      if (connection.state !== "open" || connection.silent || connection.closing) return;
      connection.socket.emit("message", { data });
    });
  }

  function closeConnection(connection: Connection, code: number, reason = "") {
    if (connection.state === "closed" || connection.state === "refused") return;
    connection.state = "closed";
    later(0, () => {
      connection.closedAt = Date.now();
      connection.socket.readyState = 3;
      connection.socket.emit("close", { code, reason, wasClean: code === 1000 });
    });
  }

  function onClientFrame(connection: Connection, data: string) {
    const message = JSON.parse(data) as ClientMessage;
    const invalid = validateClient?.(message);
    if (invalid) throw new Error(`the client sent a frame the contract rejects — ${invalid}`);
    received.push(message);
    switch (message.type) {
      case "ping":
        deliver(
          connection,
          JSON.stringify({
            type: "pong",
            t0: message.t0,
            serverTime: new Date(Date.now() + serverOffsetMs).toISOString(),
          }),
        );
        return;
      case "sub": {
        connection.subs.add(message.dropId);
        subCounts.set(message.dropId, (subCounts.get(message.dropId) ?? 0) + 1);
        const playing = scripts.get(message.dropId);
        if (!playing) return;
        const { script } = playing;
        const reply = script.subReplies[Math.min(playing.replies, script.subReplies.length - 1)];
        const first = playing.replies === 0;
        playing.replies += 1;
        if (!reply) return;
        later(reply.delayMs ?? 0, () => {
          for (const m of reply.messages) deliver(connection, JSON.stringify(m));
          if (first) runSteps(script.steps);
        });
        return;
      }
      case "unsub":
        connection.subs.delete(message.dropId);
        return;
    }
  }

  function runSteps(steps: readonly ScriptStep[]) {
    let wait = 0;
    for (const step of steps) {
      wait += step.afterMs;
      later(wait, () => {
        switch (step.do) {
          case "send":
            return fake.push(...step.messages);
          case "drop":
            return fake.drop(step.code);
          case "refuse":
            return fake.refuse(step.ms);
          case "silence":
            return fake.silence();
        }
      });
    }
  }

  const server = {
    send(socket: FakeSocket, data: string) {
      const connection = connectionOf(socket);
      if (connection.silent) return;
      const at = Math.max(Date.now() + latencyMs("up"), connection.upAt);
      connection.upAt = at;
      later(at - Date.now(), () => {
        if (connection.state === "open" && !connection.silent) onClientFrame(connection, data);
      });
    },
    // Like a real socket, frames sent before close() still reach the server, then it closes.
    close(socket: FakeSocket, code: number) {
      const connection = connectionOf(socket);
      connection.closing = true;
      later(connection.upAt - Date.now(), () => closeConnection(connection, code));
    },
  };

  class WebSocket extends FakeSocket {
    constructor(url: string) {
      super(server);
      const ticket = new URL(url).searchParams.get("ticket");
      const connection = new Connection(url, ticket, this);
      connections.push(connection);
      if (Date.now() < refuseUntil) {
        connection.state = "refused";
        later(0, () => {
          connection.closedAt = Date.now();
          this.readyState = 3;
          this.emit("error", {});
          this.emit("close", { code: 1006, reason: "", wasClean: false });
        });
        return;
      }
      if (Date.now() < hangUntil) return; // stays CONNECTING until the client gives up
      later(latencyMs("up"), () => {
        if (connection.state !== "connecting") return;
        connection.state = "open";
        this.readyState = 1;
        this.emit("open", {});
      });
    }
  }

  const fake: FakeLive = {
    WebSocket,
    received,
    connections,
    subs: (dropId) => subCounts.get(dropId) ?? 0,
    serverNow: () => Date.now() + serverOffsetMs,
    play(script) {
      scripts.set(script.dropId, { script, replies: 0 });
    },
    push(...messages) {
      for (const connection of connections) {
        for (const message of messages) {
          const forDrop =
            message.type === "pong" || connection.subs.has((message as DropMessage).dropId);
          if (forDrop) deliver(connection, JSON.stringify(message));
        }
      }
    },
    pushRaw(data) {
      for (const connection of connections) deliver(connection, data);
    },
    drop(code = 1006, reason = "") {
      for (const connection of connections) closeConnection(connection, code, reason);
    },
    hang(ms) {
      hangUntil = Date.now() + ms;
    },
    refuse(ms) {
      refuseUntil = Date.now() + ms;
    },
    silence() {
      for (const connection of connections) {
        if (connection.state === "open") connection.silent = true;
      }
    },
  };
  return fake;
}
