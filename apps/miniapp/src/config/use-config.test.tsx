// F25 AC 2: `/config` read through TanStack Query, the bundled fallback while it loads or when it fails, a minute
// fresh, and ConfigGate's reload: once for a higher `minAppBuild`, never twice for the same value.
import { CONFIG_STALE_MS, queryKeys } from "@drop/api";
import { setupMockServer } from "@drop/api/mocks/node";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, renderHook, screen, waitFor } from "@testing-library/react";
import { spawnSync } from "node:child_process";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { bootApp, memoryStorage, problem } from "../test/app";
import { APP_BUILD } from "./app-build";
import { ConfigGate, RELOADED_FOR_KEY } from "./config-gate";
import { FALLBACK_CONFIG } from "./fallback";
import { useConfig } from "./use-config";

const mock = setupMockServer();
beforeAll(() => mock.listen());
afterEach(() => mock.reset());
afterAll(() => mock.close());

const client = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (qc: QueryClient) =>
  function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
  };

describe("useConfig", () => {
  it("is the bundled fallback while loading, then the server's answer", async () => {
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    const app = bootApp({ delay: (path) => (path === "/config" ? held : undefined) });
    mock.db.config.flags.saferPlay = true;
    const { result } = renderHook(() => useConfig(app.api), { wrapper: wrap(client()) });
    expect(result.current).toEqual({ ...FALLBACK_CONFIG, fromServer: false });
    release();
    await waitFor(() => expect(result.current.fromServer).toBe(true));
    expect(result.current.flags.saferPlay).toBe(true);
    expect(result.current.minAppBuild).toBe(mock.db.config.minAppBuild);
  });

  it("stays on the fallback when /config fails", async () => {
    const app = bootApp({
      answer: (path) => (path === "/config" ? problem(503, "UNAVAILABLE") : undefined),
    });
    const qc = client();
    const { result } = renderHook(() => useConfig(app.api), { wrapper: wrap(qc) });
    await waitFor(() => expect(qc.getQueryState(queryKeys.config)?.status).toBe("error"));
    expect(result.current).toEqual({ ...FALLBACK_CONFIG, fromServer: false });
  });

  it("is fresh for a minute: a second reader in that minute sends nothing", async () => {
    const app = bootApp();
    const qc = client();
    const first = renderHook(() => useConfig(app.api), { wrapper: wrap(qc) });
    await waitFor(() => expect(first.result.current.fromServer).toBe(true));
    expect(CONFIG_STALE_MS).toBe(60_000);
    renderHook(() => useConfig(app.api), { wrapper: wrap(qc) });
    await new Promise((resolve) => setTimeout(resolve, 50)); // a stale query would refetch on this mount
    expect(app.sent.filter((s) => s.path === "/config")).toHaveLength(1);
  });

  it("the fallback is phase 1 and never asks for a reload", () => {
    expect(FALLBACK_CONFIG.flags).toEqual({
      otpLogin: true,
      telebirrLogin: false,
      topup: false,
      paidBidding: true,
      saferPlay: false,
    });
    expect(FALLBACK_CONFIG.money.demo).toBe(true);
    expect(FALLBACK_CONFIG.minAppBuild).toBeLessThanOrEqual(APP_BUILD);
  });

  it("nothing in config/ uses zustand (ADR-F11)", () => {
    const grep = spawnSync(
      "grep",
      ["-rlE", "from [\"']zustand", "src/config", "--exclude=*.test.tsx"],
      { encoding: "utf8" },
    );
    expect(grep.status).toBe(1); // grep: 1 = nothing found
    expect(grep.stdout).toBe("");
  });
});

describe("ConfigGate", () => {
  function gate(storage: Storage, reload: () => void, qc = client()) {
    const app = bootApp();
    render(
      <QueryClientProvider client={qc}>
        <ConfigGate api={app.api} reload={reload} storage={() => storage}>
          <p>app</p>
        </ConfigGate>
      </QueryClientProvider>,
    );
    return app;
  }

  it("reloads once when minAppBuild is above this build, and never again for the same value", async () => {
    mock.db.config.minAppBuild = APP_BUILD + 1;
    const storage = memoryStorage();
    const reload = vi.fn();
    gate(storage, reload);
    expect(screen.getByText("app")).toBeTruthy();
    await waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
    expect(storage.getItem(RELOADED_FOR_KEY)).toBe(String(APP_BUILD + 1));
    // The reloaded page (a new app on the same tab) gets the same answer: no second reload.
    const again = vi.fn();
    const app = gate(storage, again);
    await waitFor(() => expect(app.sent.some((s) => s.path === "/config")).toBe(true));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(again).not.toHaveBeenCalled();
  });

  it("a higher value again reloads once more", async () => {
    mock.db.config.minAppBuild = APP_BUILD + 2;
    const storage = memoryStorage();
    storage.setItem(RELOADED_FOR_KEY, String(APP_BUILD + 1));
    const reload = vi.fn();
    gate(storage, reload);
    await waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
  });

  it("never reloads at or below this build, nor on the fallback", async () => {
    mock.db.config.minAppBuild = APP_BUILD;
    const reload = vi.fn();
    const app = gate(memoryStorage(), reload);
    await waitFor(() => expect(app.sent.some((s) => s.path === "/config")).toBe(true));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(reload).not.toHaveBeenCalled();
  });

  it("a tab that can't store never reloads (no loop)", async () => {
    mock.db.config.minAppBuild = APP_BUILD + 1;
    const broken = memoryStorage();
    broken.setItem = () => {
      throw new Error("quota");
    };
    const reload = vi.fn();
    const app = gate(broken, reload);
    await waitFor(() => expect(app.sent.some((s) => s.path === "/config")).toBe(true));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(reload).not.toHaveBeenCalled();
  });
});
