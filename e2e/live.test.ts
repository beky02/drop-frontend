import type { TestInfo } from "@playwright/test";
import { afterEach, describe, expect, it, vi } from "vitest";
import { portsFor } from "../scripts/ports.mjs";

// F20a AC2 (BACKLOG "A run id in `scopeFor()`", fixed by F09): `pnpm dev` and `pnpm verify` in one checkout share its
// fake live server, so each run's scopes are its own. Each Playwright worker process loads e2e/live.ts once: loading it
// again here is another run.
const run = async (random = 0.5) => {
  vi.resetModules();
  vi.spyOn(Math, "random").mockReturnValueOnce(random);
  return import("./live");
};
const info = (testId: string, workerIndex = 0, retry = 0) =>
  ({ testId, workerIndex, retry }) as TestInfo;

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("scopeFor", () => {
  it("two runs give the same test different scope ids, and neither is the dev session's default scope", async () => {
    const first = await run(0.25);
    const second = await run(0.75);
    const test = info("3f2a1b-c0ffee", 2, 0);
    expect(first.scopeFor(test)).toBe(first.scopeFor(test)); // stable within a run
    expect(second.scopeFor(test)).not.toBe(first.scopeFor(test));
    for (const scope of [first.scopeFor(test), second.scopeFor(test)]) {
      expect(scope).toMatch(/^r[a-z0-9]+-t2-3f2a1b-c0ffee-0$/);
      expect(scope).not.toBe("default");
    }
  });

  it("is a scope the server accepts: 1–64 letters, digits, - or _, also for a long test id", async () => {
    const { scopeFor } = await run();
    const scope = scopeFor(info(`${"x".repeat(80)}/with spaces`, 11, 1));
    expect(scope).toMatch(/^[A-Za-z0-9_-]{1,64}$/);
    expect(scope.startsWith("r")).toBe(true);
  });

  it("talks to this checkout's fake live server (scripts/ports.mjs), not the main checkout's 4175", async () => {
    vi.stubEnv("DROP_PORT_BASE", "5100");
    expect((await run()).FAKE_LIVE_CONTROL).toBe("http://127.0.0.1:5101");
    vi.stubEnv("DROP_PORT_BASE", "");
    expect((await run()).FAKE_LIVE_CONTROL).toBe(`http://127.0.0.1:${portsFor().fakeLive}`);
  });
});
