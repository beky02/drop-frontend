import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DEMO_MARKER,
  LIVE_DEV_MARKERS,
  MOCK_MARKERS,
  SIM_MARKER,
  checkApiMode,
  fakeLiveAddress,
  findLiveDevCode,
  finishBuild,
  findMockCode,
  liveDevMarkers,
  LOCAL_API_BASE,
  isThisMachine,
  resolveApiBase,
  resolveApiMode,
  resolveFakeLivePort,
  syncDevWorker,
  workerSource,
} from "./api-mode.mjs";
import { MAIN_PORTS, portsFor } from "./ports.mjs";

const dirs = [];
/** A throwaway app folder with the given files (path → contents). */
function app(files = {}) {
  const dir = mkdtempSync(join(tmpdir(), "api-mode-"));
  dirs.push(dir);
  for (const [file, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, file)), { recursive: true });
    writeFileSync(join(dir, file), text);
  }
  return dir;
}
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

const CLEAN = {
  "out/index.html": "<html><h1>DROP</h1></html>",
  "out/_next/static/chunks/main.js": 'console.log("app");',
};
const MOCK_CHUNK = { "out/_next/static/chunks/mocks.js": 'n.postMessage("MOCKING_ENABLED");' };
/** The validator chunk a mock build loads lazily (F05b): ajv's options and the schema's $id. */
const VALIDATOR_CHUNK = {
  "out/_next/static/chunks/validate.js":
    'new A({strictRequired:!1});var s={$id:"https://drop.et/contracts/ws-events.schema.json"};',
};
/** The live room's demo panel (F06e), a lazy chunk of mock builds only. */
const DEMO_CHUNK = {
  "out/_next/static/chunks/demo.js": 'e.jsx("div",{"data-drop-demo":"__dropLiveDemo__"});',
};
/** Where the mock's live tickets point (F20a): this checkout's fake live server, one literal after minification. */
const ticketsChunk = (ports = portsFor()) => ({
  "out/_next/static/chunks/tickets.js": `var u="ws://${fakeLiveAddress(ports)}/v1/live";`,
});
const TICKETS_CHUNK = ticketsChunk();
/** A worktree's ports (scripts/ports.mjs), whatever this checkout is. */
const LANE = portsFor("/Users/someone/Downloads/drop-frontend-a", {});
/** A page and the chunk it loads on first load. */
const page = (script) => ({
  "out/wallet/index.html": `<html><script src="/_next/static/chunks/${script}" async=""></script></html>`,
});

describe("resolveApiMode", () => {
  it("unset is mock for next dev and live for next build", () => {
    expect(resolveApiMode(undefined, { dev: true })).toBe("mock");
    expect(resolveApiMode("", { dev: true })).toBe("mock");
    expect(resolveApiMode(undefined, { dev: false })).toBe("live");
    expect(resolveApiMode("", { dev: false })).toBe("live");
  });

  it("an explicit mode wins", () => {
    expect(resolveApiMode("live", { dev: true })).toBe("live");
    expect(resolveApiMode("mock", { dev: false })).toBe("mock");
  });

  it("anything else fails, naming the allowed values", () => {
    for (const value of ["Mock", "prod", "true", " live"]) {
      expect(() => resolveApiMode(value, { dev: false })).toThrow(
        /NEXT_PUBLIC_API_MODE.*mock.*live/,
      );
    }
  });
});

describe("next.config", () => {
  it("next.config inlines the resolved mode per phase, and refuses an unknown one", async () => {
    const { default: config } = await import("../apps/miniapp/next.config.ts");
    const previous = process.env.NEXT_PUBLIC_API_MODE;
    try {
      delete process.env.NEXT_PUBLIC_API_MODE;
      expect(config("phase-development-server").env).toMatchObject({
        NEXT_PUBLIC_API_MODE: "mock",
      });
      expect(config("phase-production-build").env).toMatchObject({ NEXT_PUBLIC_API_MODE: "live" });
      process.env.NEXT_PUBLIC_API_MODE = "mock";
      expect(config("phase-production-build").env).toMatchObject({ NEXT_PUBLIC_API_MODE: "mock" });
      process.env.NEXT_PUBLIC_API_MODE = "staging";
      expect(() => config("phase-production-build")).toThrow(/NEXT_PUBLIC_API_MODE/);
    } finally {
      if (previous === undefined) delete process.env.NEXT_PUBLIC_API_MODE;
      else process.env.NEXT_PUBLIC_API_MODE = previous;
    }
  });

  it("next.config inlines this checkout's fake live port, and refuses another (F20a)", async () => {
    const { default: config } = await import("../apps/miniapp/next.config.ts");
    try {
      // DROP_PORT_BASE moves every port: the same in the main checkout and in a worktree.
      vi.stubEnv("DROP_PORT_BASE", "5100");
      vi.stubEnv("NEXT_PUBLIC_FAKE_LIVE_PORT", "");
      expect(config("phase-development-server").env?.NEXT_PUBLIC_FAKE_LIVE_PORT).toBe("5101");
      vi.stubEnv("NEXT_PUBLIC_FAKE_LIVE_PORT", "5101"); // what `api-mode.mjs build` sets
      expect(config("phase-production-build").env?.NEXT_PUBLIC_FAKE_LIVE_PORT).toBe("5101");
      // A shell variable or an .env file pointing elsewhere: the tickets would miss the fake live server.
      vi.stubEnv("NEXT_PUBLIC_FAKE_LIVE_PORT", "29841");
      expect(() => config("phase-production-build")).toThrow(/NEXT_PUBLIC_FAKE_LIVE_PORT.*5101/);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("resolveFakeLivePort: this checkout's port, unset or equal, else it fails", () => {
    expect(resolveFakeLivePort(undefined, LANE)).toBe(String(LANE.fakeLive));
    expect(resolveFakeLivePort("", LANE)).toBe(String(LANE.fakeLive));
    expect(resolveFakeLivePort(String(LANE.fakeLive), LANE)).toBe(String(LANE.fakeLive));
    expect(() => resolveFakeLivePort("4175", LANE)).toThrow(/scripts\/ports\.mjs/);
  });
});

describe("findMockCode", () => {
  it("finds the worker file anywhere in out/", () => {
    const dir = app({
      ...CLEAN,
      "out/nested/mockServiceWorker.js": "self.addEventListener('fetch', f)",
    });
    expect(findMockCode(join(dir, "out"))).toEqual({
      workers: ["nested/mockServiceWorker.js"],
      markers: [],
    });
  });

  it.each([
    "mockServiceWorker",
    "MOCKING_ENABLED",
    "INTEGRITY_CHECK_REQUEST",
    "__dropMocks",
    "__dropMockApi__",
    "api.drop.test",
    "__dropTelebirrMock__",
    "__dropTelebirr",
    "test-+251912345142",
    "__dropLive",
  ])("finds the marker %s in any file but the worker", (marker) => {
    const dir = app({ ...CLEAN, "out/_next/static/chunks/x.js": `var a="${marker}";` });
    expect(findMockCode(join(dir, "out")).markers).toEqual(["_next/static/chunks/x.js"]);
  });

  it("a clean folder has none", () => {
    expect(findMockCode(join(app(CLEAN), "out"))).toEqual({ workers: [], markers: [] });
  });
});

describe("checkApiMode", () => {
  it("--expect live fails on mock code or a worker file, and passes a clean build", () => {
    expect(checkApiMode(app(CLEAN), "live")).toEqual([]);
    expect(checkApiMode(app({ ...CLEAN, ...MOCK_CHUNK }), "live")).toEqual([
      expect.stringContaining("_next/static/chunks/mocks.js"),
    ]);
    expect(checkApiMode(app({ ...CLEAN, "out/mockServiceWorker.js": "w" }), "live")).toEqual([
      expect.stringContaining("mockServiceWorker.js"),
    ]);
  });

  it("--expect mock fails without the worker or without MSW code", () => {
    const worker = { "out/mockServiceWorker.js": "w" };
    const all = { ...CLEAN, ...MOCK_CHUNK, ...VALIDATOR_CHUNK, ...DEMO_CHUNK, ...TICKETS_CHUNK };
    expect(checkApiMode(app({ ...all, ...worker }), "mock")).toEqual([]);
    expect(checkApiMode(app(all), "mock")).toEqual([expect.stringMatching(/worker/)]);
    expect(
      checkApiMode(app({ ...CLEAN, ...VALIDATOR_CHUNK, ...TICKETS_CHUNK, ...worker }), "mock"),
    ).toEqual([expect.stringMatching(/MSW code/), expect.stringMatching(/no demo panel/)]);
  });

  it("--expect live fails on the mock server alone (handlers and fixtures, no browser worker code)", () => {
    const chunk = {
      "out/_next/static/chunks/fixtures.js": 'var m={marker:"__dropMockApi__",handle:"Selam_42"};',
    };
    expect(checkApiMode(app({ ...CLEAN, ...chunk }), "live")).toEqual([
      expect.stringContaining("_next/static/chunks/fixtures.js"),
    ]);
  });

  it("--expect live fails on the mock telebirr bridge alone (F02b): its marker or its auth code", () => {
    for (const text of ['var b={marker:"__dropTelebirrMock__"};', 'var c="test-+251912345142";']) {
      const chunk = { "out/_next/static/chunks/telebirr.js": text };
      expect(checkApiMode(app({ ...CLEAN, ...chunk }), "live")).toEqual([
        expect.stringContaining("_next/static/chunks/telebirr.js"),
      ]);
    }
  });

  it.each(LIVE_DEV_MARKERS)(
    "--expect live fails on the live client's dev tools (F05b AC 3): %s",
    (marker) => {
      const chunk = { "out/_next/static/chunks/live.js": `var u="${marker}";` };
      expect(checkApiMode(app({ ...CLEAN, ...chunk }), "live")).toEqual([
        expect.stringMatching(/_next\/static\/chunks\/live\.js: the live client's dev tools/),
      ]);
    },
  );

  it("the dev-tools markers are the validator's, the fake servers' URLs and the mock's tickets", () => {
    expect(liveDevMarkers(MAIN_PORTS)).toEqual([
      "contracts/ws-events.schema.json",
      "strictRequired",
      "live.fake.test",
      "ws://127.0.0.1:",
      "ws://localhost",
      "ws://[::1]",
      "127.0.0.1:4175",
      "mock-ticket",
    ]);
    // A worktree (F20a): its own fake live server's address, and the main checkout's (a build that missed the port).
    expect(liveDevMarkers(LANE)).toEqual([
      "contracts/ws-events.schema.json",
      "strictRequired",
      "live.fake.test",
      "ws://127.0.0.1:",
      "ws://localhost",
      "ws://[::1]",
      `127.0.0.1:${LANE.fakeLive}`,
      "127.0.0.1:4175",
      "mock-ticket",
    ]);
    expect(LIVE_DEV_MARKERS).toEqual(liveDevMarkers(portsFor()));
  });

  it("a live build with this checkout's fake live address fails the check, in the main checkout and in a worktree (F20a AC1)", () => {
    for (const ports of [MAIN_PORTS, LANE]) {
      expect(checkApiMode(app({ ...CLEAN, ...ticketsChunk(ports) }), "live", ports)).toEqual([
        expect.stringMatching(/_next\/static\/chunks\/tickets\.js: the live client's dev tools/),
      ]);
    }
    // The control address the demo panel posts to counts too: it is the same host and port.
    const control = {
      "out/_next/static/chunks/c.js": `fetch("http://127.0.0.1:${LANE.fakeLive}/control")`,
    };
    expect(checkApiMode(app({ ...CLEAN, ...control }), "live", LANE)).toHaveLength(1);
    // A fake live URL on any other port (a build with a stray port) is still a loopback ws: URL.
    const stray = { "out/_next/static/chunks/s.js": 'var u="ws://127.0.0.1:5555/v1/live";' };
    for (const ports of [MAIN_PORTS, LANE]) {
      expect(checkApiMode(app({ ...CLEAN, ...stray }), "live", ports)).toEqual([
        expect.stringMatching(/chunks\/s\.js: the live client's dev tools/),
      ]);
    }
    expect(checkApiMode(app({ ...CLEAN, ...ticketsChunk(MAIN_PORTS) }), "live", LANE)).toHaveLength(
      1,
    );
  });

  it("a loopback ws: URL by name or IPv6 fails a live build too: ws://localhost, ws://[::1] (F12d SEC2)", () => {
    for (const url of [
      "ws://localhost:4175/v1/live",
      "ws://localhost/v1/live",
      "ws://[::1]:4175/v1/live",
    ]) {
      const chunk = { "out/_next/static/chunks/s.js": `var u="${url}";` };
      expect([url, checkApiMode(app({ ...CLEAN, ...chunk }), "live", MAIN_PORTS)]).toEqual([
        url,
        [expect.stringMatching(/chunks\/s\.js: the live client's dev tools/)],
      ]);
    }
  });

  it("--expect mock fails unless the tickets point at this checkout's fake live server (F20a)", () => {
    const base = {
      ...CLEAN,
      ...MOCK_CHUNK,
      ...VALIDATOR_CHUNK,
      ...DEMO_CHUNK,
      "out/mockServiceWorker.js": "w",
    };
    expect(checkApiMode(app({ ...base, ...ticketsChunk(LANE) }), "mock", LANE)).toEqual([]);
    expect(checkApiMode(app(base), "mock", LANE)).toEqual([
      expect.stringMatching(new RegExp(`^no 127\\.0\\.0\\.1:${LANE.fakeLive} found`)),
    ]);
    // Built for (or restored from the cache of) the main checkout: another checkout's server.
    expect(checkApiMode(app({ ...base, ...ticketsChunk(MAIN_PORTS) }), "mock", LANE)).toEqual([
      expect.stringMatching(/^no 127\.0\.0\.1:\d+ found/),
      expect.stringMatching(/tickets\.js points at 127\.0\.0\.1:4175, the main checkout's/),
    ]);
    expect(checkApiMode(app({ ...base, ...ticketsChunk(MAIN_PORTS) }), "mock", MAIN_PORTS)).toEqual(
      [],
    );
    // A port that starts with 4175 isn't the main checkout's (DROP_PORT_BASE=41750 → fake live 41751).
    const near = portsFor("/x/drop-frontend", { DROP_PORT_BASE: "41750" });
    expect(checkApiMode(app({ ...base, ...ticketsChunk(near) }), "mock", near)).toEqual([]);
    expect(checkApiMode(app({ ...base, ...ticketsChunk(near) }), "mock", LANE)).toEqual([
      expect.stringMatching(/^no 127\.0\.0\.1:\d+ found/),
    ]);
  });

  it("--expect mock fails when a page's first load carries the validator: it must be a lazy chunk (F05b)", () => {
    const base = {
      ...CLEAN,
      ...MOCK_CHUNK,
      ...VALIDATOR_CHUNK,
      ...DEMO_CHUNK,
      ...TICKETS_CHUNK,
      "out/mockServiceWorker.js": "w",
    };
    expect(checkApiMode(app({ ...base, ...page("main.js") }), "mock")).toEqual([]);
    expect(checkApiMode(app({ ...base, ...page("validate.js") }), "mock")).toEqual([
      "out/wallet/index.html loads _next/static/chunks/validate.js on first load: the contract validator must stay a lazy chunk (import() in src/lib/live.tsx).",
    ]);
  });

  it("--expect mock fails when no file carries the validator (the lazy chunk is gone, or the markers no longer match)", () => {
    const base = {
      ...CLEAN,
      ...MOCK_CHUNK,
      ...DEMO_CHUNK,
      ...TICKETS_CHUNK,
      "out/mockServiceWorker.js": "w",
    };
    expect(checkApiMode(app(base), "mock")).toEqual([expect.stringMatching(/no validator/)]);
  });

  it("findLiveDevCode lists the dev-tools files, the validator's, and the first loads that carry it", () => {
    const dir = app({
      ...CLEAN,
      ...VALIDATOR_CHUNK,
      "out/_next/static/chunks/tickets.js": 'var t="mock-ticket-"+n;',
      ...page("validate.js"),
    });
    expect(findLiveDevCode(join(dir, "out"))).toEqual({
      files: ["_next/static/chunks/tickets.js", "_next/static/chunks/validate.js"],
      validator: ["_next/static/chunks/validate.js"],
      firstLoad: [{ page: "wallet/index.html", asset: "_next/static/chunks/validate.js" }],
    });
  });

  it("the demo panel (F06e): its marker in a live build fails it, and a mock build must have it", () => {
    expect(MOCK_MARKERS).toContain(DEMO_MARKER);
    expect(checkApiMode(app({ ...CLEAN, ...DEMO_CHUNK }), "live")).toEqual([
      expect.stringContaining("out/_next/static/chunks/demo.js: MSW or mock code"),
    ]);
    const mock = {
      ...CLEAN,
      ...MOCK_CHUNK,
      ...VALIDATOR_CHUNK,
      ...TICKETS_CHUNK,
      "out/mockServiceWorker.js": "w",
    };
    expect(checkApiMode(app(mock), "mock")).toEqual([expect.stringMatching(/no demo panel/)]);
    expect(checkApiMode(app({ ...mock, ...DEMO_CHUNK }), "mock")).toEqual([]);
  });

  it("a missing out/ fails either way", () => {
    expect(checkApiMode(app(), "live")).toEqual([expect.stringMatching(/out\/ is missing/)]);
  });

  it("the live demo's sim switch (F12e, BACKLOG F22a): its sessionStorage key in a live build fails it", () => {
    expect(MOCK_MARKERS).toContain(SIM_MARKER);
    const sim = { "out/_next/static/chunks/sim.js": 'sessionStorage.getItem("drop.mocks.sim")' };
    expect(checkApiMode(app({ ...CLEAN, ...sim }), "live")).toEqual([
      expect.stringContaining("out/_next/static/chunks/sim.js: MSW or mock code"),
    ]);
    expect(checkApiMode(app(CLEAN), "live")).toEqual([]);
  });
});

describe("checkApiMode --release (F12e review SEC2)", () => {
  it("a release check fails on the local API base a build without NEXT_PUBLIC_API_BASE_URL inlines", () => {
    const local = { "out/_next/static/chunks/api.js": `var b="${LOCAL_API_BASE}";` };
    expect(checkApiMode(app({ ...CLEAN, ...local }), "live")).toEqual([]);
    expect(
      checkApiMode(app({ ...CLEAN, ...local }), "live", portsFor(), { release: true }),
    ).toEqual([expect.stringContaining("out/_next/static/chunks/api.js: the API base is")]);
    expect(checkApiMode(app(CLEAN), "live", portsFor(), { release: true })).toEqual([]);
  });

  it.each([
    "http://127.0.0.1:8000/v1",
    "http://localhost:8001/v1",
    "http://[::1]:8000/v1",
    "https://localhost/v1",
    // Every spelling of this machine, and a base not ending in /v1 (F72, F56 review SEC4).
    "http://127.0.0.2:8000/v1",
    "http://127.1.2.3/api",
    "http://0.0.0.0:8000/v1",
    "http://[0:0:0:0:0:0:0:1]:8000/v1",
    "http://[::ffff:127.0.0.1]:8000/v1",
    "http://LOCALHOST:8000/v1",
    "http://localhost.:8000/v1",
    "http://localhost:8000/",
    "http://127.0.0.1:8000",
  ])("a release check fails on any base on this machine: %s (F56; F12e SEC1-N1)", (base) => {
    const local = { "out/_next/static/chunks/api.js": `var b="${base}";` };
    expect(
      checkApiMode(app({ ...CLEAN, ...local }), "live", portsFor(), { release: true }),
    ).toEqual([expect.stringContaining("out/_next/static/chunks/api.js: the API base is")]);
  });
});

describe("checkApiMode --release: what isn't this machine (F72, F56 review SEC4)", () => {
  it.each([
    "https://api.drop.et/v1",
    "http://localhostfoo.example/v1",
    "http://localhost.evil.example/v1",
    "http://127.0.0.1.nip.io/v1",
  ])("%s passes", (base) => {
    const shipped = { "out/_next/static/chunks/api.js": `var b="${base}";` };
    expect(
      checkApiMode(app({ ...CLEAN, ...shipped }), "live", portsFor(), { release: true }),
    ).toEqual([]);
  });
});

describe("isThisMachine (F74, F12i SEC-M4, SEC3)", () => {
  it("names this machine from a parsed hostname, never a host that only looks like it", () => {
    for (const host of [
      "localhost",
      "a.b.localhost",
      "127.0.0.9",
      "0.0.0.0",
      "[::1]",
      "[::]",
      "[::ffff:7f00:1]",
    ]) {
      expect(isThisMachine(host), host).toBe(true);
    }
    for (const host of ["localhost.example", "notlocalhost", "128.0.0.1", "[::2]", "api.drop.et"]) {
      expect(isThisMachine(host), host).toBe(false);
    }
  });
});

describe("resolveApiBase (F12e, F01d Q8/SEC4)", () => {
  const LOCAL = "http://localhost:8000/v1";
  it("unset is the contract's local server, for a build on this machine", () => {
    expect(resolveApiBase(undefined, { release: false })).toBe(LOCAL);
    expect(resolveApiBase("", { release: false })).toBe(LOCAL);
  });

  it("https anywhere; plain http only to this machine (render.mjs's rule)", () => {
    expect(resolveApiBase("https://api.drop.et/v1", { release: false })).toBe(
      "https://api.drop.et/v1",
    );
    for (const local of [LOCAL, "http://127.0.0.1:8000/v1", "http://[::1]:8000/v1"]) {
      expect(resolveApiBase(local, { release: false })).toBe(local);
    }
    for (const off of [
      "http://api.drop.et/v1",
      "http://10.0.0.5:8000/v1",
      "http://localhost.evil.et/v1",
    ]) {
      expect(() => resolveApiBase(off, { release: false })).toThrow(/https:/);
    }
  });

  it("a release build: set, and https only (an unset base's local default can't ship)", () => {
    expect(resolveApiBase("https://api.drop.et/v1", { release: true })).toBe(
      "https://api.drop.et/v1",
    );
    expect(() => resolveApiBase(undefined, { release: true })).toThrow(
      /NEXT_PUBLIC_API_BASE_URL must be set/,
    );
    expect(() => resolveApiBase(LOCAL, { release: true })).toThrow(/https:/);
  });

  it("a release build refuses an https base on this machine however its address is written; a dev build still takes one (F74, F12i SEC-M4, SEC3)", () => {
    for (const local of [
      "https://localhost/v1",
      "https://LOCALHOST./v1",
      "https://api.localhost/v1",
      "https://127.0.0.1/v1",
      "https://127.1/v1",
      "https://127.9.8.7:8443/v1",
      "https://2130706433/v1",
      "https://0x7f000001/v1",
      "https://0177.0.0.1/v1",
      "https://0.0.0.0/v1",
      "https://[::1]/v1",
      "https://[0:0:0:0:0:0:0:1]/v1",
      "https://[::]/v1",
      "https://[::ffff:127.0.0.1]/v1",
      "https://[::ffff:0.0.0.0]/v1",
      "https://[::127.0.0.1]/v1",
      "https://localhost.localdomain/v1",
      "https://ip6-localhost/v1",
      "https://ip6-loopback/v1",
    ]) {
      expect(() => resolveApiBase(local, { release: true }), local).toThrow(/this machine/);
    }
    // Only a release build: a dev or smoke build may use https to this machine.
    for (const local of ["https://localhost/v1", "https://127.1/v1"]) {
      expect(resolveApiBase(local, { release: false })).toBe(local);
    }
    // Hosts that only look like it are fine (a DNS name that resolves here can't be told at build time).
    for (const remote of [
      "https://localhost.drop.et/v1",
      "https://127.0.0.1.nip.io/v1",
      "https://api.drop.et/v1",
      "https://[::2]/v1",
      "https://[::ffff:8000:1]/v1",
    ]) {
      expect(resolveApiBase(remote, { release: true })).toBe(remote);
    }
  });

  it("not a URL, or another scheme, fails", () => {
    for (const bad of ["api.drop.et/v1", "ftp://api.drop.et/v1", "wss://api.drop.et/v1"]) {
      expect(() => resolveApiBase(bad, { release: false })).toThrow(/NEXT_PUBLIC_API_BASE_URL/);
    }
  });
});

describe("the worker file follows the code", () => {
  it("dev: copies the installed worker into public/ in mock mode and removes it in live mode", () => {
    const dir = app();
    syncDevWorker(dir, "mock");
    expect(readFileSync(join(dir, "public/mockServiceWorker.js"), "utf8")).toBe(
      readFileSync(workerSource(), "utf8"),
    );
    syncDevWorker(dir, "live");
    expect(existsSync(join(dir, "public/mockServiceWorker.js"))).toBe(false);
  });

  it("finish-build: copies the worker into a mock build the shell asked for", () => {
    const dir = app({ ...CLEAN, ...MOCK_CHUNK });
    expect(finishBuild(dir, { shellMode: "mock" })).toBe("mock");
    expect(existsSync(join(dir, "out/mockServiceWorker.js"))).toBe(true);
  });

  it.each([undefined, "", "live"])(
    "finish-build: fails closed on MSW code when the shell's mode is %j (an apps/miniapp/.env* file set mock)",
    (shellMode) => {
      const dir = app({ ...CLEAN, ...MOCK_CHUNK });
      expect(() => finishBuild(dir, { shellMode })).toThrow(/NEXT_PUBLIC_API_MODE=mock/);
      expect(existsSync(join(dir, "out/mockServiceWorker.js"))).toBe(false);
    },
  );

  it("finish-build: a build with the live dev tools fails unless the shell asked for mock (F05b)", () => {
    const dir = app({ ...CLEAN, ...VALIDATOR_CHUNK });
    expect(() => finishBuild(dir, { shellMode: undefined })).toThrow(
      /live client's dev tools.*validate\.js/,
    );
    expect(() => finishBuild(dir, { shellMode: "live" })).toThrow(/NEXT_PUBLIC_API_MODE=mock/);
  });

  it("finish-build: removes a stray worker (copied from public/) from a live build", () => {
    const dir = app({ ...CLEAN, "out/mockServiceWorker.js": readFileSync(workerSource(), "utf8") });
    expect(finishBuild(dir, { shellMode: undefined })).toBe("live");
    expect(existsSync(join(dir, "out/mockServiceWorker.js"))).toBe(false);
    expect(checkApiMode(dir, "live")).toEqual([]);
  });

  it("the worker comes from the msw that @drop/api installs", () => {
    expect(workerSource()).toMatch(/msw.*mockServiceWorker\.js$/);
    expect(readFileSync(workerSource(), "utf8")).toContain("INTEGRITY_CHECKSUM");
  });
});
