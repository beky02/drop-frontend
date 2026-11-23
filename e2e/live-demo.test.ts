// AC 3 (F06e): `pnpm exec jiti e2e/live-demo.ts <state>` still works, from the shared definitions — run as a real
// process against a fake live server on its own port (FAKE_LIVE_CONTROL), its default scope read by a raw socket.
import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { WebSocket } from "ws";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { FIXTURE_IDS } from "../packages/api/src/mocks/fixtures";
import { demoRoom } from "../packages/live/src/testing/index";
import { startFakeLiveServer, type FakeLiveServer } from "./fake-live-server";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const DROP = FIXTURE_IDS.galaxy;

let server: FakeLiveServer;
beforeAll(async () => {
  server = await startFakeLiveServer({ port: 0 });
});
afterAll(() => server.close());

const cli = (state: string) =>
  promisify(execFile)("node_modules/.bin/jiti", ["e2e/live-demo.ts", state], {
    cwd: ROOT,
    env: { ...process.env, FAKE_LIVE_CONTROL: server.controlUrl },
  });

async function until(what: string, ok: () => boolean, timeoutMs = 5000) {
  const end = Date.now() + timeoutMs;
  while (!ok()) {
    if (Date.now() > end) throw new Error(`timed out waiting for ${what}`);
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

describe("AC 3 — e2e/live-demo.ts from the shared definitions", () => {
  it("sets a room (every sub gets it), then pushes an event to the open room", async () => {
    expect((await cli("outbid")).stdout).toContain("room → outbid");

    const socket = new WebSocket(`${server.url}?ticket=t`); // the default scope, as in pnpm dev
    const seen: { type: string; seq: number; [key: string]: unknown }[] = [];
    socket.on("message", (data) => seen.push(JSON.parse(String(data))));
    await new Promise((resolve) => socket.once("open", resolve));
    socket.send(JSON.stringify({ type: "sub", dropId: DROP }));
    await until("the room", () => seen.length >= 2);
    const expected = demoRoom("outbid", { dropId: DROP, nowMs: Date.now() });
    expect(seen.map(({ type, seq }) => `${type} ${seq}`)).toEqual(
      expected.messages.map(({ type, seq }) => `${type} ${seq}`),
    );
    expect(seen[1]).toMatchObject({ bidsUsed: 4, freeTokens: 0, isLeader: false });

    expect((await cli("bid")).stdout).toContain("pushed bid");
    await until("the bid", () => seen.length >= 3);
    expect(seen[2]).toMatchObject({ type: "bid", seq: 313, bid: { handle: "Meron_19" } });
    socket.close();
  });

  it("an unknown state prints the usage, every room and event, and fails", async () => {
    const run = cli("nope");
    await expect(run).rejects.toMatchObject({ code: 1 });
    const { stdout } = (await run.catch((error: { stdout: string }) => error)) as {
      stdout: string;
    };
    expect(stdout).toContain("rooms: leading, not-yet, outbid, free-bid");
    expect(stdout).toContain("events: bid, accepted, accepted-first, phase, silence");
  });
});
