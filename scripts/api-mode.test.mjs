import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  checkApiMode,
  finishBuild,
  findMockCode,
  resolveApiMode,
  syncDevWorker,
  workerSource,
} from "./api-mode.mjs";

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
      expect(config("phase-development-server").env).toEqual({ NEXT_PUBLIC_API_MODE: "mock" });
      expect(config("phase-production-build").env).toEqual({ NEXT_PUBLIC_API_MODE: "live" });
      process.env.NEXT_PUBLIC_API_MODE = "mock";
      expect(config("phase-production-build").env).toEqual({ NEXT_PUBLIC_API_MODE: "mock" });
      process.env.NEXT_PUBLIC_API_MODE = "staging";
      expect(() => config("phase-production-build")).toThrow(/NEXT_PUBLIC_API_MODE/);
    } finally {
      if (previous === undefined) delete process.env.NEXT_PUBLIC_API_MODE;
      else process.env.NEXT_PUBLIC_API_MODE = previous;
    }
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
    expect(
      checkApiMode(app({ ...CLEAN, ...MOCK_CHUNK, "out/mockServiceWorker.js": "w" }), "mock"),
    ).toEqual([]);
    expect(checkApiMode(app({ ...CLEAN, ...MOCK_CHUNK }), "mock")).toEqual([
      expect.stringMatching(/worker/),
    ]);
    expect(checkApiMode(app({ ...CLEAN, "out/mockServiceWorker.js": "w" }), "mock")).toEqual([
      expect.stringMatching(/MSW code/),
    ]);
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

  it("a missing out/ fails either way", () => {
    expect(checkApiMode(app(), "live")).toEqual([expect.stringMatching(/out\/ is missing/)]);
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
