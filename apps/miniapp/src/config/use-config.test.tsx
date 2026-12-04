// F25 AC 2: `/config` read through TanStack Query, the bundled fallback while it loads or when it fails, a minute
// fresh, and ConfigGate's reload: once for a higher `minAppBuild`, never twice for the same value.
import { CONFIG_STALE_MS, queryKeys } from "@drop/api";
import { setupMockServer } from "@drop/api/mocks/node";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, renderHook, screen, waitFor } from "@testing-library/react";
import { spawnSync } from "node:child_process";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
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

  it("is fresh for 30 minutes, and a mount past them reads nothing (F75b): only a mark (the server's word) does", async () => {
    const app = bootApp();
    const qc = client();
    const first = renderHook(() => useConfig(app.api), { wrapper: wrap(qc) });
    await waitFor(() => expect(first.result.current.fromServer).toBe(true));
    expect(CONFIG_STALE_MS).toBe(30 * 60_000);
    // The copy aged past its lifetime: a screen mounting (the room, the result: every player's same second) reads nothing.
    const state = qc.getQueryState(queryKeys.config)!;
    qc.setQueryData(queryKeys.config, state.data, { updatedAt: Date.now() - CONFIG_STALE_MS - 1 });
    renderHook(() => useConfig(app.api), { wrapper: wrap(qc) });
    expect(qc.isFetching()).toBe(0);
    expect(app.sent.filter((s) => s.path === "/config")).toHaveLength(1);
    // The server's word (FLAG_OFF, CONSENT_REQUIRED) marks it: the next reader reads it.
    await qc.invalidateQueries({ queryKey: queryKeys.config, refetchType: "none" });
    renderHook(() => useConfig(app.api), { wrapper: wrap(qc) });
    await waitFor(() => expect(app.sent.filter((s) => s.path === "/config")).toHaveLength(2));
  });

  it("never hands out defaultDrop: a drop's own terms always win (fees, ladder, max spend come from the drop)", async () => {
    const app = bootApp();
    const { result } = renderHook(() => useConfig(app.api), { wrapper: wrap(client()) });
    expect("defaultDrop" in result.current).toBe(false);
    expect("defaultDrop" in FALLBACK_CONFIG).toBe(false);
    await waitFor(() => expect(result.current.fromServer).toBe(true));
    expect("defaultDrop" in result.current).toBe(false);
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

  it("the fallback's form rules are the server's (as the mock serves them): handle, claim name, phone, OTP, consent", () => {
    for (const key of ["handle", "claimName", "phone", "otp", "bid", "live"] as const) {
      expect(FALLBACK_CONFIG[key], key).toEqual(mock.db.config[key]);
    }
    expect(FALLBACK_CONFIG.consent.currentVersion).toBe(mock.db.config.consent.currentVersion);
    // No support number before the server says one.
    expect(FALLBACK_CONFIG.support).toEqual({ phone: "", callsFrom: "", chatUrl: null });
  });

  it("nothing in config/ uses zustand (ADR-F11)", () => {
    const here = dirname(fileURLToPath(import.meta.url)); // this folder, wherever Vitest runs from
    const grep = spawnSync("grep", ["-rlE", "from [\"']zustand", here, "--exclude=*.test.tsx"], {
      encoding: "utf8",
    });
    expect(grep.status).toBe(1); // grep: 1 = nothing found
    expect(grep.stdout).toBe("");
  });
});

describe("ConfigGate", () => {
  /** Shows which config the app below the gate has: the gate's effect has run once "from server" is on screen. */
  function Probe({ api }: { api: ReturnType<typeof bootApp>["api"] }) {
    return <p>{useConfig(api).fromServer ? "from server" : "fallback"}</p>;
  }
  function gate(
    storage: Storage | undefined,
    reload: () => void,
    qc = client(),
    inLiveRoom = () => false,
  ) {
    const app = bootApp();
    const view = render(
      <QueryClientProvider client={qc}>
        <ConfigGate api={app.api} reload={reload} storage={() => storage} inLiveRoom={inLiveRoom}>
          <Probe api={app.api} />
        </ConfigGate>
      </QueryClientProvider>,
    );
    return { app, served: () => screen.findByText("from server"), unmount: view.unmount };
  }

  it("reloads once when minAppBuild is above this build, and never again for the same value", async () => {
    mock.db.config.minAppBuild = APP_BUILD + 1;
    const storage = memoryStorage();
    const reload = vi.fn();
    const first = gate(storage, reload);
    expect(screen.getByText("fallback")).toBeTruthy(); // the app renders while /config loads
    await waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
    expect(storage.getItem(RELOADED_FOR_KEY)).toBe(String(APP_BUILD + 1));
    first.unmount();
    // The reloaded page (a new app on the same tab) gets the same answer: no second reload.
    const again = vi.fn();
    await gate(storage, again).served();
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
    await gate(memoryStorage(), reload).served();
    expect(reload).not.toHaveBeenCalled();
  });

  it("a tab that can't store never reloads (no loop)", async () => {
    mock.db.config.minAppBuild = APP_BUILD + 1;
    const broken = memoryStorage();
    broken.setItem = () => {
      throw new Error("quota");
    };
    const reload = vi.fn();
    await gate(broken, reload).served();
    expect(reload).not.toHaveBeenCalled();
  });

  // F12a Q1: "a WebView can refuse a write or drop it silently" (lib/tab-store.ts); one that drops it reads null on
  // every load and would reload forever.
  it("a tab whose write is dropped silently never reloads (no loop)", async () => {
    mock.db.config.minAppBuild = APP_BUILD + 1;
    const forgetful = memoryStorage();
    forgetful.setItem = () => {};
    const reload = vi.fn();
    await gate(forgetful, reload).served();
    expect(reload).not.toHaveBeenCalled();
  });

  it("a tab with no storage at all (blocked or switched off) never reloads (no loop)", async () => {
    mock.db.config.minAppBuild = APP_BUILD + 1;
    const reload = vi.fn();
    await gate(undefined, reload).served();
    expect(reload).not.toHaveBeenCalled();
  });

  it("only the page load's first answer can reload: a later refetch (a WebView resume) never does, mid-drop", async () => {
    mock.db.config.minAppBuild = APP_BUILD;
    const qc = client();
    const reload = vi.fn();
    await gate(memoryStorage(), reload, qc).served();
    mock.db.config.minAppBuild = APP_BUILD + 1; // raised while the user is in the app
    await act(() => qc.refetchQueries({ queryKey: queryKeys.config }));
    await waitFor(() =>
      expect(qc.getQueryData<{ minAppBuild: number }>(queryKeys.config)?.minAppBuild).toBe(
        APP_BUILD + 1,
      ),
    );
    expect(reload).not.toHaveBeenCalled();
  });

  it("never reloads in the live room (a bid may be on its way); the next page load checks again", async () => {
    mock.db.config.minAppBuild = APP_BUILD + 1;
    const storage = memoryStorage();
    const reload = vi.fn();
    await gate(storage, reload, client(), () => true).served();
    expect(reload).not.toHaveBeenCalled();
    expect(storage.getItem(RELOADED_FOR_KEY)).toBeNull(); // not spent: the next load may still reload
  });
});
